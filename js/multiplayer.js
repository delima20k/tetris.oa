// Multiplayer functionality for Tetris

function getTetrisTarget() {
    try {
        const { hostname, port } = location;
        return (hostname === 'localhost' || hostname === '127.0.0.1') && port === '3000'
            ? '/game'
            : 'tetris.html';
    } catch {
        return 'tetris.html';
    }
}

// Função simples para iniciar o jogo diretamente
function playTetris() {
    console.log('🎮 Iniciando Tetris...');
    window.location.href = getTetrisTarget();
}

// Funções para manter compatibilidade
function showGameModeSelection() {
    console.log('🎮 Redirecionando diretamente para o jogo');
    window.location.href = getTetrisTarget();
}

function exploreGames() {
    const gamesSection = document.getElementById('games');
    if (gamesSection) {
        gamesSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Expor funções globalmente
window.playTetris = playTetris;
window.showGameModeSelection = showGameModeSelection;
window.exploreGames = exploreGames;

console.log('✅ Funções básicas carregadas - botão funcionará!');
    if (window.multiplayerManager) {
        window.multiplayerManager.leaveRoom();
    }


function createRoom() {
    console.log('🏗️ Criando sala...');
    if (window.multiplayerManager) {
        window.multiplayerManager.createRoom();
    } else {
        console.error('❌ MultiplayerManager não disponível');
    }
}

function joinRoom() {
    console.log('🚪 Tentando entrar em sala...');
    const roomCode = document.getElementById('room-code-input')?.value;
    if (roomCode && window.multiplayerManager) {
        window.multiplayerManager.joinRoom();
    } else {
        console.error('❌ Código da sala ou MultiplayerManager não disponível');
    }
}

function leaveRoom() {
    console.log('🚶 Saindo da sala...');
    if (window.multiplayerManager) {
        window.multiplayerManager.leaveRoom();
    }
}

// Expor funções globalmente
window.showGameModeSelection = showGameModeSelection;
window.closeGameModeModal = closeGameModeModal;
window.startSoloGame = startSoloGame;
window.showMultiplayerOptions = showMultiplayerOptions;
window.closeMultiplayerModal = closeMultiplayerModal;
window.createRoom = createRoom;
window.joinRoom = joinRoom;
window.leaveRoom = leaveRoom;

class MultiplayerManager {
    constructor() {
        // URLs do backend - ajustar conforme seu ambiente
        this.apiUrl = window.location.origin + '/tetris-game/backend/api.php';
        this.authUrl = window.location.origin + '/tetris-game/backend/auth.php';
        this.testUrl = window.location.origin + '/tetris-game/backend/test.php';
        this.currentRoom = null;
        this.sessionToken = null;
        this.pollInterval = null;
        this.lastEventId = 0;
        this.isPolling = false;
        
        this.initializeSession();
        
        // Adicionar botão de teste em desenvolvimento
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            this.addTestButton();
        }
    }
    
    addTestButton() {
        const testBtn = document.createElement('button');
        testBtn.innerHTML = '<i class="fas fa-cog"></i> Testar Backend';
        testBtn.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 20px;
            background: #ff6b35;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 5px;
            cursor: pointer;
            z-index: 1000;
            font-size: 12px;
        `;
        testBtn.onclick = () => this.testBackend();
        document.body.appendChild(testBtn);
    }
    
    async testBackend() {
        console.log('🔍 Testando conexão com backend...');
        try {
            const response = await fetch(this.testUrl);
            const result = await response.json();
            console.log('✅ Resultado do teste:', result);
            
            let message = `Backend Status: ${result.success ? '✅ Online' : '❌ Offline'}\n`;
            message += `Database: ${result.database?.status || 'Unknown'}\n`;
            message += `PHP Version: ${result.server_info?.php_version || 'Unknown'}`;
            
            alert(message);
        } catch (error) {
            console.error('❌ Erro no teste:', error);
            alert('❌ Erro: Backend não está acessível\n\nVerifique se:\n1. Servidor web está rodando\n2. PHP está configurado\n3. Banco de dados está ativo');
        }
    }
    
    async initializeSession() {
        console.log('Inicializando sessão multiplayer...');
        // Verificar se há uma sessão válida no localStorage
        this.sessionToken = localStorage.getItem('session_token');
        console.log('Token encontrado:', this.sessionToken ? 'Sim' : 'Não');
        
        if (this.sessionToken) {
            try {
                console.log('Validando sessão existente...');
                const response = await fetch(`${this.authUrl}/validate-session?token=${this.sessionToken}`);
                const result = await response.json();
                console.log('Resultado validação:', result);
                
                if (!result.success) {
                    // Sessão inválida, limpar e pedir login
                    console.log('Sessão inválida, limpando...');
                    this.sessionToken = null;
                    localStorage.removeItem('session_token');
                    this.handleAuthRequired();
                } else {
                    console.log('Sessão válida! Usuário logado.');
                }
            } catch (error) {
                console.error('Error validating session:', error);
                this.handleAuthRequired();
            }
        } else {
            console.log('Nenhuma sessão encontrada, verificando dados locais...');
            this.handleAuthRequired();
        }
    }
    
    handleAuthRequired() {
        console.log('Autenticação necessária...');
        // Se não há sessão válida, verificar se existe usuário logado no sistema atual
        const currentUserData = localStorage.getItem('userData');
        const highScores = JSON.parse(localStorage.getItem('highScores') || '[]');
        
        console.log('Dados do usuário atual:', currentUserData);
        
        if (currentUserData) {
            const userData = JSON.parse(currentUserData);
            console.log('Sincronizando dados do usuário:', userData.username);
            this.syncUserData(userData, highScores);
        } else {
            console.log('Nenhum usuário logado localmente');
            // Se não há usuário logado, mostrar mensagem
            this.showAuthMessage();
        }
    }
    
    showAuthMessage() {
        // Criar um modal de aviso em vez de alert
        const existingModal = document.getElementById('auth-required-modal');
        if (existingModal) {
            existingModal.remove();
        }
        
        const modal = document.createElement('div');
        modal.id = 'auth-required-modal';
        modal.className = 'modal';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px; text-align: center;">
                <div class="modal-header">
                    <h2><i class="fas fa-users"></i> Multiplayer</h2>
                </div>
                <div style="padding: 20px;">
                    <p>Para jogar multiplayer, você precisa estar logado.</p>
                    <p>Por favor, faça login ou crie uma conta primeiro.</p>
                    <br>
                    <button class="btn-primary" onclick="document.getElementById('login-btn').click(); document.getElementById('auth-required-modal').remove();">
                        <i class="fas fa-sign-in-alt"></i> Fazer Login
                    </button>
                    <button class="btn-secondary" onclick="document.getElementById('auth-required-modal').remove();" style="margin-left: 10px;">
                        Cancelar
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Fechar modal ao clicar fora
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }
    
    async syncUserData(userData, scores) {
        console.log('Sincronizando dados do usuário com o backend...');
        try {
            const response = await fetch(`${this.authUrl}/sync-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    user_data: userData,
                    scores: scores
                })
            });
            
            const result = await response.json();
            console.log('Resultado da sincronização:', result);
            
            if (result.success) {
                this.sessionToken = result.data.session_token;
                localStorage.setItem('session_token', this.sessionToken);
                console.log('✅ Dados sincronizados com sucesso! Multiplayer disponível.');
                
                // Adicionar indicador visual de que o multiplayer está disponível
                this.showMultiplayerReady();
            } else {
                console.error('❌ Falha na sincronização:', result.message);
                this.showAuthMessage();
            }
        } catch (error) {
            console.error('❌ Erro na sincronização:', error);
            // Se o backend não estiver disponível, mostrar mensagem apropriada
            this.showBackendError();
        }
    }
    
    showMultiplayerReady() {
        // Adicionar um indicador visual de que o multiplayer está disponível
        const indicator = document.createElement('div');
        indicator.id = 'multiplayer-ready-indicator';
        indicator.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(45deg, #00ff88, #00cc66);
            color: #000;
            padding: 10px 15px;
            border-radius: 25px;
            font-weight: bold;
            z-index: 1000;
            animation: slideInRight 0.5s ease;
            box-shadow: 0 4px 15px rgba(0, 255, 136, 0.3);
        `;
        indicator.innerHTML = '<i class="fas fa-users"></i> Multiplayer Disponível!';
        
        document.body.appendChild(indicator);
        
        // Remover após 3 segundos
        setTimeout(() => {
            if (indicator.parentNode) {
                indicator.remove();
            }
        }, 3000);
    }
    
    showBackendError() {
        console.warn('Backend não disponível, modo multiplayer desabilitado');
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px; text-align: center;">
                <div class="modal-header">
                    <h2><i class="fas fa-exclamation-triangle"></i> Servidor Offline</h2>
                </div>
                <div style="padding: 20px;">
                    <p>O servidor multiplayer está temporariamente indisponível.</p>
                    <p>Você pode jogar no modo solo enquanto isso.</p>
                    <br>
                    <button class="btn-primary" onclick="this.closest('.modal').remove(); startSoloGame();">
                        <i class="fas fa-user"></i> Jogar Solo
                    </button>
                    <button class="btn-secondary" onclick="this.closest('.modal').remove();" style="margin-left: 10px;">
                        Fechar
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }
    
    async createRoom() {
        if (!this.sessionToken) {
            this.handleAuthRequired();
            return;
        }
        
        const duration = this.getSelectedDuration();
        
        try {
            const response = await fetch(`${this.apiUrl}/create-room`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    token: this.sessionToken,
                    duration: duration
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.currentRoom = result.data;
                this.showRoomStatus();
                this.startPolling();
            } else {
                alert('Erro ao criar sala: ' + result.message);
            }
        } catch (error) {
            console.error('Error creating room:', error);
            alert('Erro de conexão. Verifique sua internet.');
        }
    }
    
    async joinRoom() {
        if (!this.sessionToken) {
            this.handleAuthRequired();
            return;
        }
        
        const roomCode = document.getElementById('room-code-input').value.toUpperCase();
        
        if (!roomCode || roomCode.length !== 6) {
            alert('Por favor, insira um código de sala válido (6 caracteres)');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiUrl}/join-room`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    token: this.sessionToken,
                    room_code: roomCode
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.currentRoom = result.data;
                this.showRoomStatus();
                this.startPolling();
                
                // Se o jogo já começou, redirecionar para o jogo
                if (result.data.status === 'in_progress') {
                    this.startMultiplayerGame();
                }
            } else {
                alert('Erro ao entrar na sala: ' + result.message);
            }
        } catch (error) {
            console.error('Error joining room:', error);
            alert('Erro de conexão. Verifique sua internet.');
        }
    }
    
    getSelectedDuration() {
        const selectedOption = document.querySelector('input[name="game-duration"]:checked');
        return parseInt(selectedOption ? selectedOption.value : 10);
    }
    
    showRoomStatus() {
        // Ocultar opções e mostrar status
        document.querySelector('.option-section').style.display = 'none';
        document.getElementById('room-status').style.display = 'block';
        
        // Atualizar informações da sala
        document.getElementById('current-room-code').textContent = this.currentRoom.room_code;
        
        // Atualizar player 1
        document.getElementById('player1-name').textContent = this.currentRoom.player1.username;
        if (this.currentRoom.player1.avatar) {
            document.getElementById('player1-avatar').innerHTML = `<img src="${this.currentRoom.player1.avatar}" alt="Avatar">`;
        }
        
        // Atualizar player 2
        if (this.currentRoom.player2) {
            const player2Slot = document.getElementById('player2-slot');
            player2Slot.classList.remove('empty');
            player2Slot.querySelector('.player-avatar').innerHTML = this.currentRoom.player2.avatar 
                ? `<img src="${this.currentRoom.player2.avatar}" alt="Avatar">`
                : '<i class="fas fa-user"></i>';
            player2Slot.querySelector('.player-name').textContent = this.currentRoom.player2.username;
            
            // Jogo pronto para começar
            this.updateRoomStatus('ready', 'Jogo iniciando...');
            setTimeout(() => this.startMultiplayerGame(), 3000);
        } else {
            this.updateRoomStatus('waiting', 'Aguardando jogador...');
        }
    }
    
    updateRoomStatus(status, text) {
        const indicator = document.querySelector('.status-indicator');
        const statusText = document.getElementById('room-status-text');
        
        indicator.className = `status-indicator ${status}`;
        statusText.textContent = text;
    }
    
    startPolling() {
        if (this.isPolling) return;
        
        this.isPolling = true;
        this.pollInterval = setInterval(async () => {
            await this.pollRoomStatus();
        }, 2000); // Poll a cada 2 segundos
    }
    
    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
            this.isPolling = false;
        }
    }
    
    async pollRoomStatus() {
        if (!this.currentRoom || !this.sessionToken) return;
        
        try {
            const response = await fetch(`${this.apiUrl}/room-status?room_id=${this.currentRoom.room_id}&token=${this.sessionToken}`);
            const result = await response.json();
            
            if (result.success) {
                const roomData = result.data;
                
                // Verificar se o segundo jogador entrou
                if (roomData.player2 && !this.currentRoom.player2) {
                    this.currentRoom = roomData;
                    this.showRoomStatus();
                }
                
                // Verificar se o jogo terminou
                if (roomData.status === 'finished') {
                    this.handleGameFinished(roomData);
                }
            }
        } catch (error) {
            console.error('Error polling room status:', error);
        }
    }
    
    startMultiplayerGame() {
        this.stopPolling();
        closeMultiplayerModal();
        
        // Salvar dados da sala para o jogo
        localStorage.setItem('multiplayerRoom', JSON.stringify(this.currentRoom));
        localStorage.setItem('multiplayerToken', this.sessionToken);
        
        // Redirecionar para o jogo multiplayer
        window.location.href = 'multiplayer-game.html';
    }
    
    handleGameFinished(roomData) {
        this.stopPolling();
        
        const winner = roomData.winner;
        const scores = roomData.final_scores;
        
        let message = 'Jogo Finalizado!\n\n';
        message += `Jogador 1: ${scores.player1} pontos\n`;
        message += `Jogador 2: ${scores.player2} pontos\n\n`;
        
        if (winner) {
            message += `Vencedor: ${winner.username}`;
        } else {
            message += 'Empate!';
        }
        
        alert(message);
        this.leaveRoom();
    }
    
    async leaveRoom() {
        this.stopPolling();
        this.currentRoom = null;
        
        // Mostrar opções novamente
        document.querySelector('.option-section').style.display = 'block';
        document.getElementById('room-status').style.display = 'none';
        
        // Limpar input
        document.getElementById('room-code-input').value = '';
    }
}

// Instanciar o gerenciador multiplayer e expor globalmente
document.addEventListener('DOMContentLoaded', function() {
    window.multiplayerManager = new MultiplayerManager();
    console.log('🚀 Multiplayer script carregado');
    
    // Fechar modais ao clicar fora
    window.onclick = function(event) {
        const gameModeModal = document.getElementById('game-mode-modal');
        const multiplayerModal = document.getElementById('multiplayer-modal');
        
        if (event.target === gameModeModal) {
            closeGameModeModal();
        }
        if (event.target === multiplayerModal) {
            closeMultiplayerModal();
        }
    };
    
    // Permitir apenas letras e números no código da sala
    const roomCodeInput = document.getElementById('room-code-input');
    if (roomCodeInput) {
        roomCodeInput.addEventListener('input', function(e) {
            e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        });
        
        roomCodeInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                joinRoom();
            }
        });
    }
    
    console.log('✅ Sistema multiplayer inicializado');
});