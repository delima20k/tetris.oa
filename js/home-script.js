// Home script - Lógica da página inicial
(function() {
console.log('🏠 Home script carregado');

// Estado interno (escopo privado para evitar conflito de variáveis globais)
let currentUser = null;
let sessionToken = null;
const LOCAL_TETRIS_PAGE = 'tetris.html';
const PAC_MAN_PAGE = 'pac-man/home.html';

function isNodeServer() {
    try {
        const { hostname, port } = location;
        return (hostname === 'localhost' || hostname === '127.0.0.1') && port === '3000';
    } catch {
        return false;
    }
}

function getTetrisTarget() {
    try {
        return isNodeServer() ? '/game' : LOCAL_TETRIS_PAGE;
    } catch {
        return LOCAL_TETRIS_PAGE;
    }
}

function getApiBase() {
    try {
        if (isNodeServer()) return `${location.protocol}//${location.host}`;
        // Se estiver servindo arquivo diretamente ou em outra porta, tenta localhost:3000
        return 'http://localhost:3000';
    } catch {
        return 'http://localhost:3000';
    }
}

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
    setupHeroPrimaryButton();
}

function loadUserSession() {
    sessionToken = localStorage.getItem('tetris_session_token');
    const username = localStorage.getItem('tetris_username');
    const email = localStorage.getItem('tetris_email');
    const avatarUrl = localStorage.getItem('tetris_avatar_url');
    const avatar = avatarUrl || localStorage.getItem('tetris_avatar');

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
            const game = btn.dataset.game || btn.closest('[data-game]')?.dataset.game || 'tetris';
            if (game === 'pacman') {
                playPacman();
            } else {
                playTetris();
            }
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

    // Pac-Man: permitir jogar clicando no card
    try {
        const pacCardTitle = Array.from(document.querySelectorAll('.game-card .game-info h3'))
            .find(h3 => h3.textContent.trim().toLowerCase() === 'pac-man');
        const pacCard = pacCardTitle?.closest('.game-card');
        if (pacCard) {
            pacCard.classList.remove('coming-soon');
            const label = pacCard.querySelector('.coming-soon-label');
            if (label) label.remove();
            pacCard.dataset.game = 'pacman';
            pacCard.addEventListener('click', (e) => {
                e.preventDefault();
                playPacman();
            });
        }
    } catch {}

    // Clique no avatar: se logado, abrir seletor de arquivo para trocar avatar
    const avatarContainer = document.querySelector('.avatar-container');
    if (avatarContainer) {
        // Criar input de arquivo oculto uma vez
        let hiddenInput = document.getElementById('avatar-file-input');
        if (!hiddenInput) {
            hiddenInput = document.createElement('input');
            hiddenInput.type = 'file';
            hiddenInput.accept = 'image/*';
            hiddenInput.id = 'avatar-file-input';
            hiddenInput.style.display = 'none';
            document.body.appendChild(hiddenInput);

            hiddenInput.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                if (file.size > 2 * 1024 * 1024) { // 2MB
                    showMessage('Imagem muito grande. Selecione até 2MB.', 'error');
                    e.target.value = '';
                    return;
                }
                try {
                    const dataUrl = await readFileAsDataURL(file);
                    // Abrir modal de ajuste com prévia e opções
                    const previewImg = document.getElementById('avatar-crop-preview');
                    if (previewImg) previewImg.src = dataUrl;
                    openModal('avatar-crop-modal');

                    const keepBtn = document.getElementById('avatar-keep-btn');
                    const cropBtn = document.getElementById('avatar-crop-btn');

                    // Remover listeners antigos (se houver)
                    keepBtn?.replaceWith(keepBtn.cloneNode(true));
                    cropBtn?.replaceWith(cropBtn.cloneNode(true));

                    const newKeepBtn = document.getElementById('avatar-keep-btn');
                    const newCropBtn = document.getElementById('avatar-crop-btn');

                    newKeepBtn?.addEventListener('click', async (ev) => {
                        ev.preventDefault();
                        try {
                            const optimized = await downscaleImage(dataUrl, 256);
                            // Salva localmente como fallback
                            localStorage.setItem('tetris_avatar', optimized);
                            if (!currentUser) currentUser = {};
                            currentUser.avatar = optimized;
                            updateUI();
                            // Tenta enviar ao servidor
                            try {
                                if (currentUser?.username) {
                                    const uploadedUrl = await uploadAvatarToServer(currentUser.username, optimized);
                                    if (uploadedUrl) {
                                        localStorage.setItem('tetris_avatar_url', uploadedUrl);
                                        currentUser.avatar = uploadedUrl;
                                        updateUI();
                                    }
                                }
                            } catch {}
                            closeModal('avatar-crop-modal');
                            showMessage('Avatar atualizado!', 'success');
                        } catch (err) {
                            console.error(err);
                            showMessage('Falha ao processar a imagem.', 'error');
                        }
                    });

                    newCropBtn?.addEventListener('click', async (ev) => {
                        ev.preventDefault();
                        try {
                            const squared = await cropSquare(dataUrl, 256);
                            // Salva localmente como fallback
                            localStorage.setItem('tetris_avatar', squared);
                            if (!currentUser) currentUser = {};
                            currentUser.avatar = squared;
                            updateUI();
                            // Tenta enviar ao servidor
                            try {
                                if (currentUser?.username) {
                                    const uploadedUrl = await uploadAvatarToServer(currentUser.username, squared);
                                    if (uploadedUrl) {
                                        localStorage.setItem('tetris_avatar_url', uploadedUrl);
                                        currentUser.avatar = uploadedUrl;
                                        updateUI();
                                    }
                                }
                            } catch {}
                            closeModal('avatar-crop-modal');
                            showMessage('Avatar recortado e atualizado!', 'success');
                        } catch (err) {
                            console.error(err);
                            showMessage('Falha ao recortar a imagem.', 'error');
                        }
                    });
                } catch (err) {
                    console.error('Erro ao processar avatar:', err);
                    showMessage('Falha ao carregar a imagem do avatar.', 'error');
                } finally {
                    // limpar input para permitir re-seleção do mesmo arquivo
                    e.target.value = '';
                }
            });
        }

        avatarContainer.addEventListener('click', (e) => {
            e.preventDefault();
            if (!currentUser) {
                showMessage('Faça login para alterar seu avatar.', 'error');
                openModal('login-modal');
                return;
            }
            hiddenInput.click();
        });
    }

    // Abrir modal de conta via menu do usuário (ícone seta no user-profile ou clique no nome)
    const profileContainer = document.getElementById('user-profile');
    if (profileContainer) {
        // Ao clicar na área do perfil, abrir o modal de conta
        profileContainer.addEventListener('click', (e) => {
            // Evitar conflito com dropdown padrão: priorizar modal de conta
            if (!currentUser) {
                showMessage('Faça login para acessar sua conta.', 'error');
                openModal('login-modal');
                return;
            }
            e.preventDefault();
            openAccountModal();
        });
    }

    // Dropdown do avatar: ações
    const dropdown = document.querySelector('.user-profile .dropdown');
    if (dropdown) {
        const menu = dropdown.querySelector('.dropdown-menu');
        const btn = dropdown.querySelector('.dropdown-btn');
        const linkPerfil = menu?.querySelector('a[href="#profile"]');
        const linkConfig = menu?.querySelector('a[href="#settings"]');
        const linkScores = menu?.querySelector('a[href="#scores"]');
        const linkLogout = menu?.querySelector('#logout-btn');

        // Toggle simples do dropdown
        btn?.addEventListener('click', (e) => {
            e.stopPropagation();
            menu?.classList.toggle('open');
        });
        document.addEventListener('click', () => menu?.classList.remove('open'));

        function openAccountTab(tabId) {
            openAccountModal();
            // aguardar o modal aplicar DOM, depois alternar a aba
            setTimeout(() => {
                const tabs = document.querySelectorAll('.account-tab');
                const panels = document.querySelectorAll('.tab-panel');
                tabs.forEach(t => t.classList.remove('active'));
                panels.forEach(p => p.classList.remove('active'));
                const targetTab = Array.from(tabs).find(t => t.getAttribute('data-tab') === tabId);
                const targetPanel = document.getElementById(tabId);
                targetTab?.classList.add('active');
                targetPanel?.classList.add('active');
            }, 50);
        }

        linkPerfil?.addEventListener('click', (e) => { e.preventDefault(); if (!currentUser) return openModal('login-modal'); openAccountTab('tab-perfil'); });
        linkConfig?.addEventListener('click', (e) => { e.preventDefault(); if (!currentUser) return openModal('login-modal'); openAccountTab('tab-config'); });
        linkScores?.addEventListener('click', (e) => { e.preventDefault(); if (!currentUser) return openModal('login-modal'); openAccountTab('tab-scores'); });
        linkLogout?.addEventListener('click', (e) => { e.preventDefault(); logout(); });
    }

    // Links Pac-Man removidos (sem jogo Pac-Man ativo)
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
    window.location.href = getTetrisTarget();
}

function playTetris() {
    console.log('🎮 Iniciando Tetris imediatamente');
    setLastPlayed({ key: 'tetris', label: 'Jogar Tetris', href: LOCAL_TETRIS_PAGE });
    refreshHeroPrimary();
    navigateToTetris();
}

function playPacman() {
    console.log('👻 Iniciando Pac-Man');
    setLastPlayed({ key: 'pacman', label: 'Jogar Pac-Man', href: PAC_MAN_PAGE });
    refreshHeroPrimary();
    window.location.href = resolveGameHref(PAC_MAN_PAGE);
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

// Modal de Conta: lógica
function openAccountModal() {
    // Popular campos
    const avatarEl = document.getElementById('account-avatar-preview');
    const usernameEl = document.getElementById('account-username');
    const genderEl = document.getElementById('account-gender');
    const emailEl = document.getElementById('account-email');
    const phoneEl = document.getElementById('account-phone');
    const totalPointsEl = document.getElementById('account-total-points');
    const rankingTbody = document.getElementById('ranking-tbody');

    const storedAvatar = localStorage.getItem('tetris_avatar');
    if (avatarEl) avatarEl.src = storedAvatar || '';
    if (usernameEl) usernameEl.value = currentUser?.username || '';
    if (genderEl) genderEl.value = localStorage.getItem('tetris_gender') || '';
    if (emailEl) emailEl.value = localStorage.getItem('tetris_email') || currentUser?.email || '';
    if (phoneEl) phoneEl.value = localStorage.getItem('tetris_phone') || '';

    // Total de pontos do usuário (somatório das pontuações salvas no perfil local)
    const users = JSON.parse(localStorage.getItem('retroGamesUsers') || '[]');
    const session = localStorage.getItem('retroGamesSession') || sessionStorage.getItem('retroGamesSession');
    let totalPoints = 0;
    if (session) {
        try {
            const sessionData = JSON.parse(session);
            const me = users.find(u => u.id === sessionData.userId);
            if (me && Array.isArray(me.scores)) {
                totalPoints = me.scores.reduce((sum, s) => sum + (s.score || 0), 0);
            }
        } catch {}
    }
    if (totalPointsEl) totalPointsEl.textContent = totalPoints.toString();

    // Ranking: tenta servidor, senão fallback local
    (async () => {
        try {
            const remote = await fetchRankingFromServer();
            if (remote && Array.isArray(remote) && rankingTbody) {
                rankingTbody.innerHTML = remote.map(r => `
                    <tr>
                        <td style="padding:8px;">${r.position}</td>
                        <td style="padding:8px;">${r.name}</td>
                        <td style="padding:8px; text-align:right;">${r.total_score}</td>
                    </tr>
                `).join('');
            }
        } catch {
            // Fallback local simples
            const ranking = users.map(u => ({
                name: u.name || u.username || 'Jogador',
                points: Array.isArray(u.scores) ? u.scores.reduce((sum, s) => sum + (s.score || 0), 0) : 0
            })).sort((a,b) => b.points - a.points);
            if (rankingTbody) {
                rankingTbody.innerHTML = ranking.map((r, idx) => `
                    <tr>
                        <td style="padding:8px;">${idx+1}</td>
                        <td style="padding:8px;">${r.name}</td>
                        <td style="padding:8px; text-align:right;">${r.points}</td>
                    </tr>
                `).join('');
            }
        }
    })();

    // Tabs
    setupAccountTabs();

    // Botões de ação
    const changeAvatarBtn = document.getElementById('account-change-avatar');
    if (changeAvatarBtn) {
        changeAvatarBtn.onclick = (e) => {
            e.preventDefault();
            // Reutilizar o fluxo de troca do avatar do header
            const hiddenInput = document.getElementById('avatar-file-input');
            if (hiddenInput) hiddenInput.click();
        };
    }

    const saveProfileBtn = document.getElementById('account-save-profile');
    saveProfileBtn?.addEventListener('click', async (e) => {
        e.preventDefault();
        const newUsername = usernameEl?.value?.trim();
        const newGender = genderEl?.value || '';
        if (newUsername) {
            // Atualizar estado local e armazenamento do login simples
            currentUser.username = newUsername;
            localStorage.setItem('tetris_username', newUsername);
        }
        localStorage.setItem('tetris_gender', newGender);
        // Persistir no servidor (best-effort)
        try {
            const email = emailEl?.value?.trim() || localStorage.getItem('tetris_email') || '';
            const phone = phoneEl?.value?.trim() || localStorage.getItem('tetris_phone') || '';
            await saveProfileToServer(currentUser.username, email, newGender, phone);
        } catch {}
        updateUI();
        showMessage('Perfil atualizado!', 'success');
    });

    const saveSettingsBtn = document.getElementById('account-save-settings');
    saveSettingsBtn?.addEventListener('click', async (e) => {
        e.preventDefault();
        const newEmail = emailEl?.value?.trim() || '';
        const newPhone = phoneEl?.value?.trim() || '';
        if (newEmail) {
            localStorage.setItem('tetris_email', newEmail);
        }
        if (newPhone) {
            localStorage.setItem('tetris_phone', newPhone);
        }
        // Persistir no servidor (best-effort)
        try {
            await saveProfileToServer(currentUser?.username || '', newEmail, localStorage.getItem('tetris_gender') || '', newPhone);
        } catch {}
        showMessage('Configurações salvas!', 'success');
    });

    openModal('account-modal');
}

function setupAccountTabs() {
    const tabs = document.querySelectorAll('.account-tab');
    const panels = document.querySelectorAll('.tab-panel');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.getAttribute('data-tab');
            const panel = document.getElementById(target);
            panel?.classList.add('active');
        });
    });
}

// Utilitários para processamento de imagem
function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function downscaleImage(dataUrl, maxSize = 256, quality = 0.9) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            let { width, height } = img;
            const maxDimension = Math.max(width, height);
            if (maxDimension > maxSize) {
                const scale = maxSize / maxDimension;
                width = Math.round(width * scale);
                height = Math.round(height * scale);
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            // Preservar transparência quando possível
            const isPng = (typeof dataUrl === 'string') && dataUrl.startsWith('data:image/png');
            const out = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality);
            resolve(out);
        };
        img.onerror = reject;
        img.src = dataUrl;
    });
}

function cropSquare(dataUrl, targetSize = 256, quality = 0.9) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const minSide = Math.min(img.width, img.height);
            const sx = Math.floor((img.width - minSide) / 2);
            const sy = Math.floor((img.height - minSide) / 2);
            const canvas = document.createElement('canvas');
            canvas.width = targetSize;
            canvas.height = targetSize;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);
            // Preservar transparência quando possível
            const isPng = (typeof dataUrl === 'string') && dataUrl.startsWith('data:image/png');
            const out = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality);
            resolve(out);
        };
        img.onerror = reject;
        img.src = dataUrl;
    });
}

// Chamada de API: salvar perfil
async function saveProfileToServer(username, email, gender, phone) {
    if (!username) return;
    const res = await fetch(`${getApiBase()}/users/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, gender, phone })
    });
    if (!res.ok) throw new Error('Falha ao salvar perfil');
    return res.json();
}

// Chamada de API: enviar avatar (dataURL)
async function uploadAvatarToServer(username, dataUrl) {
    if (!username || !dataUrl) return null;
    const res = await fetch(`${getApiBase()}/users/avatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, image: dataUrl })
    });
    if (!res.ok) throw new Error('Falha ao enviar avatar');
    const data = await res.json();
    return data?.avatarUrl || null;
}

// Chamada de API: ranking
async function fetchRankingFromServer() {
    const res = await fetch(`${getApiBase()}/ranking`);
    if (!res.ok) throw new Error('Falha ao obter ranking');
    return res.json();
}

// Expor funções globalmente
window.playTetris = playTetris;
window.playPacman = playPacman;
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

// Último jogo jogado → botão da hero
function normalizeGameHref(href) {
    if (!href) return href;
    const trimmed = href.trim();
    if (!trimmed) return trimmed;
    if (trimmed === '/game') return LOCAL_TETRIS_PAGE;
    if (trimmed.startsWith('index.html')) {
        return trimmed.replace('index.html', LOCAL_TETRIS_PAGE);
    }
    const lower = trimmed.toLowerCase();
    const lowerNoQuery = lower.split('?')[0].split('#')[0];
    if (lowerNoQuery.endsWith('pacman-jogo.html') || lowerNoQuery.endsWith('pac-man/index.html')) {
        return PAC_MAN_PAGE;
    }
    const normalizedPacPath = PAC_MAN_PAGE.toLowerCase();
    if (lowerNoQuery === normalizedPacPath || lowerNoQuery === `/game/${normalizedPacPath}`) {
        return PAC_MAN_PAGE;
    }
    return trimmed;
}

function resolveGameHref(rawHref) {
    const normalized = normalizeGameHref(rawHref);
    const onNode = isNodeServer();
    if (!normalized) return getTetrisTarget();
    if (normalized === LOCAL_TETRIS_PAGE) {
        return onNode ? '/game' : LOCAL_TETRIS_PAGE;
    }
    if (normalized.startsWith('/')) {
        return normalized;
    }
    return onNode ? `/game/${normalized}` : normalized;
}

function setLastPlayed(info){
    // info: { key, label, href }
    try {
        if (info && info.href) {
            info = { ...info, href: normalizeGameHref(info.href) };
        }
        localStorage.setItem('retro_last_game', JSON.stringify(info));
    } catch {}
}

function getLastPlayed(){
    try {
        const raw = JSON.parse(localStorage.getItem('retro_last_game') || 'null');
        if (raw && raw.href) {
            const normalized = normalizeGameHref(raw.href);
            if (normalized !== raw.href) {
                raw.href = normalized;
                localStorage.setItem('retro_last_game', JSON.stringify(raw));
            }
        }
        return raw;
    } catch {
        return null;
    }
}

function setupHeroPrimaryButton(){
    const btn = document.getElementById('hero-primary-btn');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const lp = getLastPlayed();
        if (lp && lp.href){
            // Resolver rota dependendo se está no backend Node ou arquivo local
            window.location.href = resolveGameHref(lp.href);
        } else {
            // Padrão: Tetris
            playTetris();
        }
    });
    refreshHeroPrimary();
}

function refreshHeroPrimary(){
    const btn = document.getElementById('hero-primary-btn');
    if (!btn) return;
    const lp = getLastPlayed();
    const normalizedHref = lp?.href ? normalizeGameHref(lp.href) : null;
    if (normalizedHref) {
        btn.dataset.lastGameHref = normalizedHref;
    } else {
        delete btn.dataset.lastGameHref;
    }
    btn.querySelector('i')?.classList.add('fa-play');
    if (lp && lp.label){ btn.lastChild.nodeType === 3 ? btn.lastChild.nodeValue = ` ${lp.label}` : (btn.appendChild(document.createTextNode(` ${lp.label}`))); }
    else { btn.lastChild.nodeType === 3 ? btn.lastChild.nodeValue = ' Jogar' : (btn.appendChild(document.createTextNode(' Jogar'))); }
}

console.log('✅ home-script.js carregado completamente');
})();