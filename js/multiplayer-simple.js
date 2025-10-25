// Sistema completo de navegação e modais para Tetris

// Variáveis globais
let currentUser = null;
let sessionToken = null;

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

// Função principal para iniciar Tetris
function playTetris() {
    console.log('🎮 Iniciando Tetris...');
    
    // Tentar mostrar modal primeiro
    const modal = document.getElementById('game-mode-modal');
    if (modal) {
        modal.style.display = 'flex';
        console.log('✅ Modal de seleção de modo exibido');
    } else {
        console.log('⚠️ Modal não encontrado, redirecionando diretamente');
        window.location.href = getTetrisTarget();
    }
}

// Função alternativa para seleção de modo
function showGameModeSelection() {
    console.log('🎮 Abrindo seleção de modo de jogo');
    playTetris(); // Usar a mesma lógica
}

// Função para modo solo
function startSoloGame() {
    console.log('🎮 Iniciando jogo solo');
    closeModal('game-mode-modal');
    window.location.href = getTetrisTarget();
}

// Funções de modal
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        console.log(`📋 Modal ${modalId} fechado`);
    }
}

function closeGameModeModal() {
    closeModal('game-mode-modal');
}

// Função para explorar jogos
function exploreGames() {
    const gamesSection = document.getElementById('games');
    if (gamesSection) {
        gamesSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Funções de autenticação básica
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'flex';
        console.log(`📋 Modal ${modalId} aberto`);
    }
}

// Funções multiplayer básicas
function showMultiplayerOptions() {
    console.log('👥 Verificando opções multiplayer');
    
    // Verificar se há usuário logado (simulado)
    const token = localStorage.getItem('tetris_session_token');
    if (!token) {
        alert('Faça login para jogar no modo multiplayer!');
        closeModal('game-mode-modal');
        setTimeout(() => openModal('login-modal'), 500);
        return;
    }
    
    closeModal('game-mode-modal');
    openModal('multiplayer-modal');
}

function closeMultiplayerModal() {
    closeModal('multiplayer-modal');
}

function createRoom() {
    alert('Funcionalidade em desenvolvimento!');
}

function joinRoom() {
    const roomCode = document.getElementById('room-code-input')?.value;
    if (!roomCode) {
        alert('Digite o código da sala!');
        return;
    }
    alert('Funcionalidade em desenvolvimento!');
}

function leaveRoom() {
    closeModal('multiplayer-modal');
    alert('Você saiu da sala');
}

// Sistema de login básico
function switchToLogin() {
    closeModal('register-modal');
    openModal('login-modal');
}

function switchToRegister() {
    closeModal('login-modal');
    openModal('register-modal');
}

// Expor todas as funções globalmente
window.playTetris = playTetris;
window.showGameModeSelection = showGameModeSelection;
window.startSoloGame = startSoloGame;
window.closeModal = closeModal;
window.closeGameModeModal = closeGameModeModal;
window.exploreGames = exploreGames;
window.openModal = openModal;
window.showMultiplayerOptions = showMultiplayerOptions;
window.closeMultiplayerModal = closeMultiplayerModal;
window.createRoom = createRoom;
window.joinRoom = joinRoom;
window.leaveRoom = leaveRoom;
window.switchToLogin = switchToLogin;
window.switchToRegister = switchToRegister;

// Log de inicialização
console.log('✅ Sistema completo carregado - todas as funções disponíveis!');

// Configurar eventos quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM carregado, configurando eventos...');
    
    // Fechar modais ao clicar fora
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    });
    
    console.log('✅ Sistema totalmente inicializado!');
});