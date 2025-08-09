// Game State
let gameState = {
    apiKey: '',
    currentScreen: 'room',
    roomCode: '',
    playerId: '',
    playerName: '',
    playerTeam: 'red',
    isHost: false,
    roomRef: null,
    listeners: []
};

// Generate unique player ID
function generatePlayerId() {
    return Math.random().toString(36).substring(2, 15);
}

// Screen Management
function showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenName + 'Screen').classList.add('active');
    gameState.currentScreen = screenName;
    
    // Show room code in header if in a room
    const roomInfo = document.getElementById('roomInfo');
    if (gameState.roomCode && screenName !== 'apiKey' && screenName !== 'room') {
        roomInfo.style.display = 'block';
        document.getElementById('roomCodeDisplay').textContent = gameState.roomCode;
    } else {
        roomInfo.style.display = 'none';
    }
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    gameState.playerId = generatePlayerId();
    
    // Check Firebase availability and show warning if needed
    if (!firebaseEnabled || !database) {
        document.getElementById('firebaseWarning').style.display = 'block';
        document.getElementById('joinRoomForm').style.display = 'none';
        document.querySelector('.divider').style.display = 'none';
    }
    
    showScreen('room');
});

// API Key Screen
document.getElementById('apiKeyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const apiKey = document.getElementById('apiKeyInput').value;
    
    if (apiKey.trim()) {
        gameState.apiKey = apiKey;
        
        // Local mode
        if (gameState.roomCode === 'LOCAL') {
            gameState.localRoom.apiKey = btoa(apiKey);
            gameState.localRoom.needsApiKey = false;
            showScreen('team');
            return;
        }
        
        // Firebase mode
        if (gameState.roomRef) {
            try {
                // Save API key to Firebase room (encrypted for basic security)
                const encryptedKey = btoa(apiKey); // Base64 encode for basic obfuscation
                await gameState.roomRef.child('apiKey').set(encryptedKey);
                showScreen('team');
            } catch (error) {
                console.error('Error saving API key:', error);
                alert('APIキーの保存に失敗しました');
            }
        }
    }
});

// Room Selection Screen
document.getElementById('createRoomBtn').addEventListener('click', async () => {
    console.log('Create room button clicked');
    
    // Check if Firebase is available
    if (!firebaseEnabled || !database) {
        console.log('Firebase not available, using local mode');
        // Local mode - no real multiplayer
        gameState.isHost = true;
        gameState.roomCode = 'LOCAL';
        
        // Create mock room data
        gameState.localRoom = {
            created: Date.now(),
            host: gameState.playerId,
            state: 'waiting',
            needsApiKey: true,
            players: {},
            topics: {},
            skipVotes: {},
            debate: {
                active: false,
                redLife: 100,
                blueLife: 100,
                currentTurn: 'red',
                currentTopic: '',
                messages: {}
            }
        };
        
        document.getElementById('currentRoomCode').textContent = 'LOCAL MODE';
        document.getElementById('apiRoomCode').textContent = 'LOCAL MODE';
        document.querySelector('.waiting-message').style.display = 'none';
        
        showScreen('apiKey');
        return;
    }
    
    try {
        const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        gameState.roomCode = roomCode;
        gameState.isHost = true;
        
        console.log('Creating room with code:', roomCode);
        
        // Create room in Firebase
        gameState.roomRef = database.ref('rooms/' + roomCode);
        await gameState.roomRef.set({
            created: Date.now(),
            host: gameState.playerId,
            state: 'waiting',
            needsApiKey: true,
            players: {},
            topics: {},
            skipVotes: {},
            debate: {
                active: false,
                redLife: 100,
                blueLife: 100,
                currentTurn: 'red',
                currentTopic: '',
                messages: {}
            }
        });
        
        console.log('Room created successfully');
        
        document.getElementById('currentRoomCode').textContent = roomCode;
        document.getElementById('apiRoomCode').textContent = roomCode;
        
        // Hide waiting message for host
        document.querySelector('.waiting-message').style.display = 'none';
        
        showScreen('apiKey');
        setupRoomListeners();
    } catch (error) {
        console.error('Error creating room:', error);
        alert('ルーム作成に失敗しました。Firebaseの設定を確認してください。');
    }
});

document.getElementById('joinRoomForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const roomCode = document.getElementById('roomCodeInput').value.toUpperCase();
    
    // Check if room exists
    const snapshot = await database.ref('rooms/' + roomCode).once('value');
    if (snapshot.exists()) {
        gameState.roomCode = roomCode;
        gameState.roomRef = database.ref('rooms/' + roomCode);
        document.getElementById('currentRoomCode').textContent = roomCode;
        document.getElementById('apiRoomCode').textContent = roomCode;
        
        const roomData = snapshot.val();
        
        // Check if room has API key
        if (roomData.apiKey) {
            // Decrypt and use shared API key
            gameState.apiKey = atob(roomData.apiKey);
            showScreen('team');
        } else if (roomData.needsApiKey) {
            // Room needs API key - show waiting message
            document.getElementById('apiKeyForm').style.display = 'none';
            document.querySelector('.waiting-message').style.display = 'block';
            showScreen('apiKey');
        } else {
            showScreen('team');
        }
        
        setupRoomListeners();
    } else {
        alert('ルームが見つかりません');
    }
});

// Team Selection
document.querySelectorAll('.team-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.team-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        gameState.playerTeam = btn.dataset.team;
    });
});

document.getElementById('teamForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('playerName').value;
    if (name.trim()) {
        gameState.playerName = name;
        
        // Add player to room
        await gameState.roomRef.child('players/' + gameState.playerId).set({
            name: name,
            team: gameState.playerTeam,
            joined: Date.now()
        });
        
        // Start game if host
        if (gameState.isHost) {
            setTimeout(() => {
                gameState.roomRef.child('state').set('topic');
                gameState.roomRef.child('topicDeadline').set(Date.now() + 60000);
            }, 3000);
        }
    }
});

// Setup room listeners
function setupRoomListeners() {
    // Local mode - no listeners needed
    if (!gameState.roomRef) {
        console.log('Local mode - no Firebase listeners');
        return;
    }
    
    try {
        // Listen for API key changes
        const apiKeyRef = gameState.roomRef.child('apiKey');
        const apiKeyListener = apiKeyRef.on('value', (snapshot) => {
            const encryptedKey = snapshot.val();
            if (encryptedKey) {
                gameState.apiKey = atob(encryptedKey);
                // Remove needsApiKey flag once key is set
                if (gameState.isHost) {
                    gameState.roomRef.child('needsApiKey').remove();
                }
                if (gameState.currentScreen === 'apiKey') {
                    showScreen('team');
                }
            }
        });
        gameState.listeners.push(() => apiKeyRef.off('value', apiKeyListener));
        
        // Listen for player changes
        const playersRef = gameState.roomRef.child('players');
        const playersListener = playersRef.on('value', (snapshot) => {
            const players = snapshot.val() || {};
            updateTeamDisplays(players);
        });
        gameState.listeners.push(() => playersRef.off('value', playersListener));
        
        // Listen for state changes
        const stateRef = gameState.roomRef.child('state');
        const stateListener = stateRef.on('value', (snapshot) => {
            const state = snapshot.val();
            if (state === 'topic') {
                showScreen('topic');
                setupTopicListeners();
            } else if (state === 'debate') {
                showScreen('debate');
                setupDebateListeners();
            } else if (state === 'gameOver') {
                showScreen('gameOver');
            }
        });
        gameState.listeners.push(() => stateRef.off('value', stateListener));
    } catch (error) {
        console.error('Error setting up listeners:', error);
    }
}

// Update team displays
function updateTeamDisplays(players) {
    const redPlayers = [];
    const bluePlayers = [];
    
    Object.values(players).forEach(player => {
        if (player.team === 'red') {
            redPlayers.push(player.name);
        } else {
            bluePlayers.push(player.name);
        }
    });
    
    // Update waiting room display
    document.getElementById('waitingRedTeam').innerHTML = redPlayers.map(name => `<li>${name}</li>`).join('');
    document.getElementById('waitingBlueTeam').innerHTML = bluePlayers.map(name => `<li>${name}</li>`).join('');
    
    // Update topic screen display
    document.getElementById('redTeamList').innerHTML = redPlayers.map(name => `<li>${name}</li>`).join('');
    document.getElementById('blueTeamList').innerHTML = bluePlayers.map(name => `<li>${name}</li>`).join('');
    
    // Update skip count
    document.getElementById('totalPlayers').textContent = Object.keys(players).length;
}

// Topic Selection
function setupTopicListeners() {
    // Listen for topics
    const topicsRef = gameState.roomRef.child('topics');
    const topicsListener = topicsRef.on('value', (snapshot) => {
        const topics = snapshot.val() || {};
        updateTopicsList(topics);
    });
    gameState.listeners.push(() => topicsRef.off('value', topicsListener));
    
    // Listen for skip votes
    const skipRef = gameState.roomRef.child('skipVotes');
    const skipListener = skipRef.on('value', (snapshot) => {
        const skipVotes = snapshot.val() || {};
        document.getElementById('skipCount').textContent = Object.keys(skipVotes).length;
    });
    gameState.listeners.push(() => skipRef.off('value', skipListener));
    
    // Listen for deadline
    const deadlineRef = gameState.roomRef.child('topicDeadline');
    const deadlineListener = deadlineRef.on('value', (snapshot) => {
        const deadline = snapshot.val();
        if (deadline) {
            startTimer(deadline);
        }
    });
    gameState.listeners.push(() => deadlineRef.off('value', deadlineListener));
}

document.getElementById('topicForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const topicInput = document.getElementById('topicInput');
    const topic = topicInput.value.trim();
    
    if (topic) {
        const topicId = Date.now().toString();
        await gameState.roomRef.child('topics/' + topicId).set({
            text: topic,
            submittedBy: gameState.playerName,
            votes: {}
        });
        topicInput.value = '';
    }
});

function updateTopicsList(topics) {
    const list = document.getElementById('topicsList');
    
    if (Object.keys(topics).length === 0) {
        list.innerHTML = '<p>まだお題が提案されていません</p>';
        return;
    }
    
    list.innerHTML = Object.entries(topics).map(([id, topic]) => {
        const voteCount = Object.keys(topic.votes || {}).length;
        const hasVoted = topic.votes && topic.votes[gameState.playerId];
        
        return `
            <li class="${hasVoted ? 'voted' : ''}">
                <div class="topic-content">
                    <span class="topic-text">${topic.text}</span>
                    <span class="topic-author">by ${topic.submittedBy}</span>
                </div>
                <div class="topic-actions">
                    <span class="vote-count">${voteCount} 票</span>
                    <button onclick="voteTopic('${id}')" 
                            class="${hasVoted ? 'voted-btn' : ''}">
                        ${hasVoted ? '投票済み' : '投票'}
                    </button>
                </div>
            </li>
        `;
    }).join('');
}

async function voteTopic(topicId) {
    // Remove previous votes
    const topicsSnapshot = await gameState.roomRef.child('topics').once('value');
    const topics = topicsSnapshot.val() || {};
    
    for (const [id, topic] of Object.entries(topics)) {
        if (topic.votes && topic.votes[gameState.playerId]) {
            await gameState.roomRef.child(`topics/${id}/votes/${gameState.playerId}`).remove();
        }
    }
    
    // Add new vote
    await gameState.roomRef.child(`topics/${topicId}/votes/${gameState.playerId}`).set(true);
}

document.getElementById('skipBtn').addEventListener('click', async () => {
    await gameState.roomRef.child('skipVotes/' + gameState.playerId).set(true);
    
    // Check if majority voted to skip
    const playersSnapshot = await gameState.roomRef.child('players').once('value');
    const skipSnapshot = await gameState.roomRef.child('skipVotes').once('value');
    
    const playerCount = Object.keys(playersSnapshot.val() || {}).length;
    const skipCount = Object.keys(skipSnapshot.val() || {}).length;
    
    if (skipCount > playerCount / 2 && gameState.isHost) {
        selectTopicAndStartDebate();
    }
});

let timerInterval;
function startTimer(deadline) {
    if (timerInterval) clearInterval(timerInterval);
    
    timerInterval = setInterval(async () => {
        const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;
        
        document.getElementById('timer').textContent = 
            `残り時間: ${minutes}:${seconds.toString().padStart(2, '0')}`;
        
        if (remaining === 0 && gameState.isHost) {
            clearInterval(timerInterval);
            selectTopicAndStartDebate();
        }
    }, 1000);
}

async function selectTopicAndStartDebate() {
    const topicsSnapshot = await gameState.roomRef.child('topics').once('value');
    const topics = topicsSnapshot.val() || {};
    
    if (Object.keys(topics).length === 0) return;
    
    // Find topic with most votes
    let maxVotes = 0;
    let selectedTopic = '';
    
    for (const [id, topic] of Object.entries(topics)) {
        const voteCount = Object.keys(topic.votes || {}).length;
        if (voteCount > maxVotes) {
            maxVotes = voteCount;
            selectedTopic = topic.text;
        }
    }
    
    // If no votes, select random topic
    if (!selectedTopic) {
        const topicArray = Object.values(topics);
        selectedTopic = topicArray[Math.floor(Math.random() * topicArray.length)].text;
    }
    
    // Start debate
    await gameState.roomRef.child('debate/currentTopic').set(selectedTopic);
    await gameState.roomRef.child('debate/active').set(true);
    await gameState.roomRef.child('state').set('debate');
}

// Debate Screen
function setupDebateListeners() {
    // Listen for debate updates
    const debateRef = gameState.roomRef.child('debate');
    const debateListener = debateRef.on('value', (snapshot) => {
        const debate = snapshot.val();
        if (debate) {
            updateDebateScreen(debate);
        }
    });
    gameState.listeners.push(() => debateRef.off('value', debateListener));
}

function updateDebateScreen(debate) {
    // Update topic
    document.getElementById('currentTopic').textContent = debate.currentTopic || '';
    
    // Update life bars
    document.getElementById('redLife').textContent = debate.redLife;
    document.getElementById('blueLife').textContent = debate.blueLife;
    document.getElementById('redLifeBar').style.width = debate.redLife + '%';
    document.getElementById('blueLifeBar').style.width = debate.blueLife + '%';
    
    // Update life bar colors
    updateLifeBarColor('redLifeBar', debate.redLife);
    updateLifeBarColor('blueLifeBar', debate.blueLife);
    
    // Update turn
    document.getElementById('currentTurn').textContent = 
        debate.currentTurn === 'red' ? 'チーム赤' : 'チーム青';
    
    // Show/hide "your turn" message
    const yourTurn = document.getElementById('yourTurn');
    if (debate.currentTurn === gameState.playerTeam) {
        yourTurn.style.display = 'block';
        document.getElementById('debateInput').disabled = false;
        document.getElementById('sendBtn').disabled = false;
    } else {
        yourTurn.style.display = 'none';
        document.getElementById('debateInput').disabled = true;
        document.getElementById('sendBtn').disabled = true;
    }
    
    // Update messages
    if (debate.messages) {
        displayMessages(debate.messages);
    }
    
    // Check for game over
    if (debate.redLife <= 0 || debate.blueLife <= 0) {
        const winner = debate.redLife > 0 ? 'red' : 'blue';
        document.getElementById('winnerText').textContent = 
            `チーム${winner === 'red' ? '赤' : '青'}の勝利！`;
        if (gameState.isHost) {
            gameState.roomRef.child('state').set('gameOver');
        }
    }
}

function updateLifeBarColor(barId, life) {
    const bar = document.getElementById(barId);
    if (life > 60) {
        bar.style.backgroundColor = '#4CAF50';
    } else if (life > 30) {
        bar.style.backgroundColor = '#FFC107';
    } else {
        bar.style.backgroundColor = '#F44336';
    }
}

function displayMessages(messages) {
    const container = document.getElementById('messagesContainer');
    
    // Convert messages object to array and sort by timestamp
    const messageArray = Object.values(messages).sort((a, b) => a.timestamp - b.timestamp);
    
    if (messageArray.length === 0) {
        container.innerHTML = '<p class="no-messages">まだ議論が始まっていません</p>';
        return;
    }
    
    container.innerHTML = messageArray.map(msg => `
        <div class="message ${msg.team}">
            <div class="message-header">
                <span class="player-name">${msg.player}</span>
                <span class="team-badge ${msg.team}">
                    チーム${msg.team === 'red' ? '赤' : '青'}
                </span>
            </div>
            <p class="message-content">${msg.message}</p>
            ${msg.damage ? `
                <div class="message-impact">
                    <span class="damage">ダメージ: -${msg.damage}</span>
                    ${msg.comment ? `<p class="judge-comment">審判: ${msg.comment}</p>` : ''}
                </div>
            ` : ''}
        </div>
    `).join('');
    
    container.scrollTop = container.scrollHeight;
}

document.getElementById('debateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const input = document.getElementById('debateInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    const debateSnapshot = await gameState.roomRef.child('debate').once('value');
    const debate = debateSnapshot.val();
    
    if (debate.currentTurn !== gameState.playerTeam) {
        alert('あなたのターンではありません！');
        return;
    }
    
    // Add message to Firebase
    const messageId = Date.now().toString();
    await gameState.roomRef.child('debate/messages/' + messageId).set({
        team: gameState.playerTeam,
        player: gameState.playerName,
        message: message,
        timestamp: Date.now()
    });
    
    input.value = '';
    
    // Evaluate with ChatGPT
    try {
        const evaluation = await evaluateArgument(message, debate);
        
        // Update message with evaluation
        await gameState.roomRef.child('debate/messages/' + messageId).update({
            damage: evaluation.damage,
            comment: evaluation.comment
        });
        
        // Apply damage and switch turn
        const targetTeam = gameState.playerTeam === 'red' ? 'blue' : 'red';
        const newLife = Math.max(0, debate[targetTeam + 'Life'] - evaluation.damage);
        
        await gameState.roomRef.child('debate').update({
            [`${targetTeam}Life`]: newLife,
            currentTurn: targetTeam
        });
        
    } catch (error) {
        console.error('Error evaluating argument:', error);
        // Switch turn anyway
        const targetTeam = gameState.playerTeam === 'red' ? 'blue' : 'red';
        await gameState.roomRef.child('debate/currentTurn').set(targetTeam);
    }
});

async function evaluateArgument(message, debate) {
    const messagesArray = debate.messages ? Object.values(debate.messages) : [];
    const recentMessages = messagesArray
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 5)
        .reverse();
    
    const prompt = `あなたはディベートの審判です。お題は「${debate.currentTopic}」です。
    
チーム${gameState.playerTeam === 'red' ? '赤' : '青'}が次の主張をしました：
「${message}」

これまでの議論の流れ：
${recentMessages.map(m => 
    `${m.team === 'red' ? '赤' : '青'}チーム: ${m.message}`
).join('\n')}

この主張を評価して以下を提供してください：
1. ダメージスコア（0-30）：議論の有効性に基づく
2. 短いコメント（最大50文字）：主張の強みまたは弱み

JSON形式で回答してください：{"damage": 数値, "comment": "コメント"}`;

    try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${gameState.apiKey}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [
                    { role: 'user', content: prompt }
                ],
                temperature: 0.7
            })
        });

        if (!response.ok) {
            throw new Error('API request failed');
        }

        const data = await response.json();
        const content = data.choices[0].message.content;
        
        try {
            return JSON.parse(content);
        } catch {
            return {
                damage: Math.floor(Math.random() * 20) + 5,
                comment: "興味深い主張です"
            };
        }
    } catch (error) {
        console.error('OpenAI API error:', error);
        return {
            damage: Math.floor(Math.random() * 20) + 5,
            comment: "評価を続行中..."
        };
    }
}

// Game Over Screen
document.getElementById('newGameBtn').addEventListener('click', () => {
    // Clean up listeners
    gameState.listeners.forEach(cleanup => cleanup());
    gameState.listeners = [];
    
    // Reset state
    gameState = {
        apiKey: gameState.apiKey,
        currentScreen: 'room',
        roomCode: '',
        playerId: generatePlayerId(),
        playerName: '',
        playerTeam: 'red',
        isHost: false,
        roomRef: null,
        listeners: []
    };
    
    showScreen('room');
});

document.getElementById('returnToRoomBtn').addEventListener('click', async () => {
    // Reset room for new game
    if (gameState.isHost) {
        await gameState.roomRef.update({
            state: 'waiting',
            topics: {},
            skipVotes: {},
            debate: {
                active: false,
                redLife: 100,
                blueLife: 100,
                currentTurn: 'red',
                currentTopic: '',
                messages: {}
            }
        });
    }
    
    showScreen('team');
});