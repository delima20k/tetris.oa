// Home script - Lógica da página inicial
(function() {
console.log('🏠 Home script carregado');

// Estado interno (escopo privado para evitar conflito de variáveis globais)
let currentUser = null;
let sessionToken = null;

function runInit() {
    initializePage();
    setupEventListeners();
}

// Inicialização resiliente
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        console.log('📄 DOM carregado');
        runInit();
    });
} else {
    // DOM já carregado
    runInit();
}

function initializePage() {
    // Carregar sessão do usuário se existir
    loadUserSession();
    updateUI();
}

function loadUserSession() {
    sessionToken = localStorage.getItem('tetris_session_token');
    const username = localStorage.getItem('tetris_username');
    const email = localStorage.getItem('tetris_email');
    const avatar = localStorage.getItem('tetris_avatar');

    if (sessionToken && username) {
        currentUser = { username, email, avatar };
        console.log('✅ Sessão do usuário carregada:', username);
    } else {
        console.log('👤 Usuário não logado');
    }
}

function updateUI() {
    const authButtons = document.getElementById('auth-buttons');
    const userProfile = document.getElementById('user-profile');
    const usernameEl = document.getElementById('username');
    const userAvatar = document.getElementById('user-avatar');
    const defaultAvatar = document.getElementById('default-avatar');

    if (currentUser) {
        // Usuário logado
        if (authButtons) authButtons.style.display = 'none';
        if (userProfile) userProfile.style.display = 'flex';
        if (usernameEl) usernameEl.textContent = currentUser.username;
        
        if (currentUser.avatar && userAvatar) {
            userAvatar.src = currentUser.avatar;
            userAvatar.style.display = 'block';
            if (defaultAvatar) defaultAvatar.style.display = 'none';
        } else {
            if (userAvatar) userAvatar.style.display = 'none';
            if (defaultAvatar) defaultAvatar.style.display = 'flex';
        }
    } else {
        // Usuário não logado
        if (authButtons) authButtons.style.display = 'flex';
        if (userProfile) userProfile.style.display = 'none';
    }
}

function setupEventListeners() {
    // Botões de autenticação
    const loginBtn = document.getElementById('login-btn');
    const registerBtn = document.getElementById('register-btn');
    const logoutBtn = document.getElementById('logout-btn');

    if (loginBtn) {
        loginBtn.addEventListener('click', () => openModal('login-modal'));
    }
    
    if (registerBtn) {
        registerBtn.addEventListener('click', () => openModal('register-modal'));
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    // Forms de autenticação
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }

    // Fechar modais ao clicar fora
    window.addEventListener('click', function(event) {
        if (event.target.classList && event.target.classList.contains('modal')) {
            event.target.classList.remove('active');
        }
    });

    // Garantir que o botão "Jogar Agora" dispare o jogo
    const playNowButtons = document.querySelectorAll('.play-btn');
    playNowButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            playTetris();
        });
    });

    // Também tornar o card destacado clicável de forma confiável
    const featuredCard = document.querySelector('.game-card.featured');
    if (featuredCard) {
        featuredCard.addEventListener('click', (e) => {
            e.preventDefault();
            playTetris();
        });
    }
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        // Garantir que o modal respeite as transições definidas no CSS (.modal.active)
        modal.classList.add('active');
        console.log(`📋 Modal ${modalId} aberto`);
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        // Remover classe ativa e, após transição, garantir limpeza se necessário
        modal.classList.remove('active');
        console.log(`📋 Modal ${modalId} fechado`);
    }
}

function switchToLogin() {
    closeModal('register-modal');
    openModal('login-modal');
}

function switchToRegister() {
    closeModal('login-modal');
    openModal('register-modal');
}

async function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    console.log('🔐 Tentativa de login:', email);
    
    // Simulação de login bem-sucedido para teste
    const userData = {
        username: email.split('@')[0],
        email: email,
        avatar: null
    };
    
    // Salvar no localStorage
    localStorage.setItem('tetris_session_token', 'fake-token-' + Date.now());
    localStorage.setItem('tetris_username', userData.username);
    localStorage.setItem('tetris_email', userData.email);
    
    currentUser = userData;
    sessionToken = localStorage.getItem('tetris_session_token');
    
    updateUI();
    closeModal('login-modal');
    showMessage('Login realizado com sucesso!', 'success');
}

async function handleRegister(event) {
    event.preventDefault();
    
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm').value;
    
    if (password !== confirmPassword) {
        showMessage('As senhas não coincidem!', 'error');
        return;
    }
    
    console.log('📝 Tentativa de registro:', email);
    
    // Simulação de registro bem-sucedido
    const userData = {
        username: name,
        email: email,
        avatar: null
    };
    
    // Salvar no localStorage
    localStorage.setItem('tetris_session_token', 'fake-token-' + Date.now());
    localStorage.setItem('tetris_username', userData.username);
    localStorage.setItem('tetris_email', userData.email);
    
    currentUser = userData;
    sessionToken = localStorage.getItem('tetris_session_token');
    
    updateUI();
    closeModal('register-modal');
    showMessage('Conta criada com sucesso!', 'success');
}

function logout() {
    // Limpar sessão
    localStorage.removeItem('tetris_session_token');
    localStorage.removeItem('tetris_username');
    localStorage.removeItem('tetris_email');
    localStorage.removeItem('tetris_avatar');
    
    currentUser = null;
    sessionToken = null;
    
    updateUI();
    showMessage('Logout realizado com sucesso!', 'success');
    
    console.log('🚪 Usuário deslogado');
}

function showMessage(message, type = 'info') {
    const messageEl = document.createElement('div');
    messageEl.textContent = message;
    messageEl.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        z-index: 10000;
        background: ${type === 'success' ? '#00aa00' : type === 'error' ? '#aa0000' : '#0066aa'};
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        animation: slideInRight 0.3s ease;
    `;
    
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
        if (messageEl && messageEl.parentElement) {
            messageEl.remove();
        }
    }, 3000);
}

// Função principal para mostrar seleção de modo de jogo
function navigateToTetris() {
    // Se estiver rodando via Node/Express (localhost:3000), use a rota /game que serve o frontend
    const onNodeServer = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') && location.port === '3000';
    const target = onNodeServer ? '/game' : 'tetris.html';
    window.location.href = target;
}

function playTetris() {
    console.log('🎮 Iniciando Tetris imediatamente');
    navigateToTetris();
}

function showGameModeSelection() {
    console.log('🎮 Abrindo seleção de modo de jogo');
    playTetris(); // Usar a mesma lógica
}

// Função para explorar jogos
function exploreGames() {
    const gamesSection = document.getElementById('games');
    if (gamesSection) {
        gamesSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Funções do modal de seleção de modo (compatibilidade com multiplayer-simple.js)
function closeGameModeModal() {
    closeModal('game-mode-modal');
}

function startSoloGame() {
    console.log('🎮 Iniciando jogo solo');
    closeModal('game-mode-modal');
    navigateToTetris();
}

function showMultiplayerOptions() {
    console.log('👥 Verificando opções multiplayer');
    
    if (!currentUser) {
        showMessage('Faça login para jogar no modo multiplayer!', 'error');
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
    if (!currentUser) {
        showMessage('Faça login para criar uma sala!', 'error');
        return;
    }
    
    showMessage('Funcionalidade em desenvolvimento!', 'info');
}

function joinRoom() {
    if (!currentUser) {
        showMessage('Faça login para entrar em uma sala!', 'error');
        return;
    }
    
    const roomCode = document.getElementById('room-code-input')?.value;
    if (!roomCode) {
        showMessage('Digite o código da sala!', 'error');
        return;
    }
    
    showMessage('Funcionalidade em desenvolvimento!', 'info');
}

function leaveRoom() {
    closeModal('multiplayer-modal');
    showMessage('Você saiu da sala', 'info');
}

// Expor funções globalmente
window.playTetris = playTetris;
window.showGameModeSelection = showGameModeSelection;
window.exploreGames = exploreGames;
window.openModal = openModal;
window.closeModal = closeModal;
window.switchToLogin = switchToLogin;
window.switchToRegister = switchToRegister;
window.logout = logout;
window.closeGameModeModal = closeGameModeModal;
window.startSoloGame = startSoloGame;
window.showMultiplayerOptions = showMultiplayerOptions;
window.closeMultiplayerModal = closeMultiplayerModal;
window.createRoom = createRoom;
window.joinRoom = joinRoom;
window.leaveRoom = leaveRoom;

console.log('✅ home-script.js carregado completamente');
})();