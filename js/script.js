// Tetris Game JavaScript
class TetrisGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById('next-canvas');
        this.nextCtx = this.nextCanvas.getContext('2d');
        
        // Configurações do jogo
        this.BOARD_WIDTH = 10;
        this.BOARD_HEIGHT = 20;
        this.BLOCK_SIZE = 35; // Aumentado de 30 para 35
        
        // Estado do jogo
        this.board = [];
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.isGameOver = false;
        this.isPaused = false;
        this.dropTime = 0;
        this.dropInterval = 1000; // 1 segundo
        
        // Controle de redimensionamento
        this.resizeTimeout = null;
        this.lastTouchTime = 0;
        
        // Efeitos visuais
        this.particles = [];
        this.explosions = [];
        this.scoreBonuses = [];
        this.comboCount = 0;
        this.lastLineClearTime = 0;
        
        // Sistema de áudio
        this.audioContext = null;
        this.sounds = {};
        this.audioEnabled = true;
        
        // Sistema de gravação
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.isRecording = false;
        this.recordingStartTime = 0;
        this.recordingTimer = null;
        this.webcamStream = null;
        this.screenStream = null;
        this.combinedStream = null;
        this.webcamEnabled = false;
        this.webcamSize = 'medium'; // small, medium, large
        this.webcamPosition = 'bottom-left'; // bottom-left, bottom-right, top-left, top-right
        this.webcamCoords = { x: 20, y: 20 };
        this.floatingWebcam = null;
        
        // Definição das peças
        this.pieces = {
            I: {
                shape: [
                    [0, 0, 0, 0],
                    [1, 1, 1, 1],
                    [0, 0, 0, 0],
                    [0, 0, 0, 0]
                ],
                color: '#00ffff'
            },
            O: {
                shape: [
                    [1, 1],
                    [1, 1]
                ],
                color: '#ffff00'
            },
            T: {
                shape: [
                    [0, 1, 0],
                    [1, 1, 1],
                    [0, 0, 0]
                ],
                color: '#800080'
            },
            S: {
                shape: [
                    [0, 1, 1],
                    [1, 1, 0],
                    [0, 0, 0]
                ],
                color: '#00ff00'
            },
            Z: {
                shape: [
                    [1, 1, 0],
                    [0, 1, 1],
                    [0, 0, 0]
                ],
                color: '#ff0000'
            },
            J: {
                shape: [
                    [1, 0, 0],
                    [1, 1, 1],
                    [0, 0, 0]
                ],
                color: '#0000ff'
            },
            L: {
                shape: [
                    [0, 0, 1],
                    [1, 1, 1],
                    [0, 0, 0]
                ],
                color: '#ffa500'
            }
        };
        
        this.pieceTypes = Object.keys(this.pieces);
        
        this.init();
    }
    
    init() {
        this.initBoard();
        this.setupCanvas();
        this.initAudio();
        this.bindEvents();
        this.spawnPiece();
        this.gameLoop();
        this.loadHighScores();
    }
    
    initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.createSounds();
        } catch (error) {
            console.log('Audio não suportado:', error);
            this.audioEnabled = false;
        }
    }
    
    createSounds() {
        // Sons usando Web Audio API
        this.sounds = {
            move: () => this.playTone(200, 0.1, 'square'),
            rotate: () => this.playTone(300, 0.1, 'sawtooth'),
            drop: () => this.playTone(150, 0.2, 'triangle'),
            land: () => this.playTone(120, 0.25, 'square'), // Som quando a peça pousa no chão
            collision: () => this.playTone(80, 0.15, 'sawtooth'), // Som de colisão lateral
            hardDrop: () => this.playSequence([200, 150, 100], 0.05), // Som de queda rápida
            bounce: () => this.playTone(180, 0.1, 'triangle'), // Som de ricochete
            lineClear: () => this.playSequence([400, 500, 600, 700], 0.1),
            tetris: () => this.playSequence([800, 900, 1000, 1100, 1200], 0.15),
            gameOver: () => this.playSequence([200, 150, 100, 50], 0.3)
        };
    }
    
    playTone(frequency, duration, type = 'sine') {
        if (!this.audioEnabled || !this.audioContext) return;
        
        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
            oscillator.type = type;
            
            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        } catch (error) {
            console.log('Erro ao reproduzir som:', error);
        }
    }
    
    playSequence(frequencies, noteDuration) {
        if (!this.audioEnabled) return;
        
        frequencies.forEach((freq, index) => {
            setTimeout(() => {
                this.playTone(freq, noteDuration);
            }, index * noteDuration * 1000);
        });
    }
    
    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.handleResize());
        window.addEventListener('orientationchange', () => {
            setTimeout(() => this.handleResize(), 100);
        });
    }
    
    resizeCanvas() {
        const container = this.canvas.parentElement;
        const containerRect = container.getBoundingClientRect();
        
        // Calcular o tamanho ideal do canvas baseado no container
        const maxWidth = Math.min(containerRect.width * 0.9, 500); // Aumentado de 400 para 500
        const maxHeight = Math.min(window.innerHeight * 0.75, 900); // Aumentado de 800 para 900
        
        // Manter a proporção 1:2 (largura:altura)
        let canvasWidth = maxWidth;
        let canvasHeight = maxWidth * 2;
        
        if (canvasHeight > maxHeight) {
            canvasHeight = maxHeight;
            canvasWidth = maxHeight * 0.5;
        }
        
        // Calcular o tamanho do bloco baseado no canvas - com tamanho mínimo maior
        this.BLOCK_SIZE = Math.max(25, Math.floor(canvasWidth / this.BOARD_WIDTH)); // Mínimo aumentado de 20 para 25
        
        // Ajustar as dimensões finais do canvas
        this.canvas.width = this.BLOCK_SIZE * this.BOARD_WIDTH;
        this.canvas.height = this.BLOCK_SIZE * this.BOARD_HEIGHT;
        
        // Aplicar CSS para responsividade
        this.canvas.style.width = this.canvas.width + 'px';
        this.canvas.style.height = this.canvas.height + 'px';
        this.canvas.style.maxWidth = '100%';
        this.canvas.style.height = 'auto';
    }
    
    handleResize() {
        if (this.resizeTimeout) {
            clearTimeout(this.resizeTimeout);
        }
        
        this.resizeTimeout = setTimeout(() => {
            this.resizeCanvas();
            // Reposicionar webcam se estiver ativa
            if (this.floatingWebcam && this.webcamEnabled) {
                this.positionWebcam();
            }
        }, 250);
    }
    
    initBoard() {
        this.board = Array(this.BOARD_HEIGHT).fill().map(() => Array(this.BOARD_WIDTH).fill(0));
    }
    
    bindEvents() {
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
        
        // Inicializar áudio no primeiro clique/toque do usuário
        const initAudioOnInteraction = () => {
            if (this.audioContext && this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            document.removeEventListener('click', initAudioOnInteraction);
            document.removeEventListener('touchstart', initAudioOnInteraction);
        };
        
        document.addEventListener('click', initAudioOnInteraction);
        document.addEventListener('touchstart', initAudioOnInteraction);
        
        // Prevenir zoom e scroll em dispositivos móveis
        document.addEventListener('touchstart', (e) => {
            if (e.touches.length > 1) {
                e.preventDefault();
            }
        }, { passive: false });
        
        document.addEventListener('touchend', (e) => {
            const now = Date.now();
            if (now - this.lastTouchTime < 300) {
                e.preventDefault();
            }
            this.lastTouchTime = now;
        }, { passive: false });
        
        // Controles móveis com melhor responsividade
        this.setupMobileControls();
        
        // Botões do game over
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.restart();
        });
        
        document.getElementById('save-score-btn').addEventListener('click', () => {
            this.saveScore();
        });
        
        // Botão de controle de áudio
        document.getElementById('audio-toggle').addEventListener('click', () => {
            this.toggleAudio();
        });
        
        // Controles de gravação
        document.getElementById('webcam-toggle').addEventListener('click', () => {
            this.toggleWebcam();
        });
        
        document.getElementById('screen-record').addEventListener('click', () => {
            if (this.isRecording) {
                this.stopRecording();
            } else {
                this.startScreenRecording();
            }
        });
        
        document.getElementById('start-recording').addEventListener('click', () => {
            this.startRecording();
        });
        
        document.getElementById('stop-recording').addEventListener('click', () => {
            this.stopRecording();
        });
        
        document.getElementById('download-recording').addEventListener('click', () => {
            this.downloadRecording();
        });
        
        document.getElementById('webcam-size').addEventListener('click', () => {
            this.cycleWebcamSize();
        });
        
        document.getElementById('webcam-position').addEventListener('click', () => {
            this.toggleWebcamPosition();
        });
    }
    
    setupMobileControls() {
        const buttons = {
            'left-btn': () => this.movePiece(-1, 0),
            'right-btn': () => this.movePiece(1, 0),
            'down-btn': () => this.movePiece(0, 1),
            'rotate-btn': () => this.rotatePiece(),
            'pause-btn': () => this.togglePause()
        };
        
        Object.entries(buttons).forEach(([id, action]) => {
            const button = document.getElementById(id);
            
            // Touch events
            button.addEventListener('touchstart', (e) => {
                e.preventDefault();
                action();
                button.style.transform = 'scale(0.95)';
            }, { passive: false });
            
            button.addEventListener('touchend', (e) => {
                e.preventDefault();
                button.style.transform = 'scale(1)';
            }, { passive: false });
            
            // Mouse events para desktop
            button.addEventListener('mousedown', (e) => {
                e.preventDefault();
                action();
                button.style.transform = 'scale(0.95)';
            });
            
            button.addEventListener('mouseup', (e) => {
                e.preventDefault();
                button.style.transform = 'scale(1)';
            });
            
            button.addEventListener('mouseleave', (e) => {
                button.style.transform = 'scale(1)';
            });
        });
        
        // Gestos swipe no canvas
        this.setupSwipeControls();
    }
    
    setupSwipeControls() {
        let touchStartX = 0;
        let touchStartY = 0;
        let touchEndX = 0;
        let touchEndY = 0;
        
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        }, { passive: false });
        
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            touchEndX = e.changedTouches[0].screenX;
            touchEndY = e.changedTouches[0].screenY;
            this.handleSwipe(touchStartX, touchStartY, touchEndX, touchEndY);
        }, { passive: false });
    }
    
    handleSwipe(startX, startY, endX, endY) {
        const deltaX = endX - startX;
        const deltaY = endY - startY;
        const minSwipeDistance = 30;
        
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            // Swipe horizontal
            if (Math.abs(deltaX) > minSwipeDistance) {
                if (deltaX > 0) {
                    this.movePiece(1, 0); // Direita
                } else {
                    this.movePiece(-1, 0); // Esquerda
                }
            }
        } else {
            // Swipe vertical
            if (Math.abs(deltaY) > minSwipeDistance) {
                if (deltaY > 0) {
                    this.movePiece(0, 1); // Baixo
                } else {
                    this.rotatePiece(); // Cima = rotacionar
                }
            }
        }
        
        // Tap rápido = rotacionar
        if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) {
            this.rotatePiece();
        }
    }
    
    handleKeyPress(e) {
        if (this.isGameOver) return;
        
        switch(e.code) {
            case 'ArrowLeft':
                e.preventDefault();
                this.movePiece(-1, 0);
                break;
            case 'ArrowRight':
                e.preventDefault();
                this.movePiece(1, 0);
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.movePiece(0, 1);
                break;
            case 'ArrowUp':
            case 'Space':
                e.preventDefault();
                this.rotatePiece();
                break;
            case 'KeyP':
                e.preventDefault();
                this.togglePause();
                break;
            case 'KeyR':
                e.preventDefault();
                this.restart();
                break;
        }
    }
    
    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();
        
        // Posicionar peça no topo do tabuleiro
        this.currentPiece.x = Math.floor((this.BOARD_WIDTH - this.currentPiece.shape[0].length) / 2);
        this.currentPiece.y = 0;
        
        // Verificar game over
        if (this.isCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.shape)) {
            this.gameOver();
        }
        
        this.drawNextPiece();
    }
    
    getRandomPiece() {
        const type = this.pieceTypes[Math.floor(Math.random() * this.pieceTypes.length)];
        const piece = this.pieces[type];
        return {
            shape: piece.shape,
            color: piece.color,
            x: 0,
            y: 0
        };
    }
    
    movePiece(dx, dy) {
        if (!this.currentPiece || this.isPaused) return;
        
        const newX = this.currentPiece.x + dx;
        const newY = this.currentPiece.y + dy;
        
        if (!this.isCollision(newX, newY, this.currentPiece.shape)) {
            this.currentPiece.x = newX;
            this.currentPiece.y = newY;
            
            // Efeito sonoro de movimento
            if (dx !== 0) {
                this.sounds.move?.();
            } else if (dy > 0) {
                this.sounds.drop?.();
            }
            
            return true;
        } else {
            // Som de colisão quando a peça não pode se mover
            if (dx !== 0) {
                // Tentativa de movimento lateral bloqueada
                this.sounds.collision?.();
            }
        }
        
        return false;
    }
    
    rotatePiece() {
        if (!this.currentPiece || this.isPaused) return;
        
        const rotatedShape = this.rotateMatrix(this.currentPiece.shape);
        
        if (!this.isCollision(this.currentPiece.x, this.currentPiece.y, rotatedShape)) {
            this.currentPiece.shape = rotatedShape;
            this.sounds.rotate?.();
            this.createRotationEffect();
        } else {
            // Som de colisão quando a rotação é bloqueada
            this.sounds.collision?.();
        }
    }
    
    createRotationEffect() {
        const centerX = (this.currentPiece.x + this.currentPiece.shape[0].length / 2) * this.BLOCK_SIZE;
        const centerY = (this.currentPiece.y + this.currentPiece.shape.length / 2) * this.BLOCK_SIZE;
        
        for (let i = 0; i < 8; i++) {
            this.createParticle(centerX, centerY, '#ffffff', 0.5);
        }
    }
    
    rotateMatrix(matrix) {
        const rows = matrix.length;
        const cols = matrix[0].length;
        const rotated = Array(cols).fill().map(() => Array(rows).fill(0));
        
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                rotated[j][rows - 1 - i] = matrix[i][j];
            }
        }
        
        return rotated;
    }
    
    isCollision(x, y, shape) {
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const newX = x + col;
                    const newY = y + row;
                    
                    if (newX < 0 || newX >= this.BOARD_WIDTH || 
                        newY >= this.BOARD_HEIGHT || 
                        (newY >= 0 && this.board[newY][newX])) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    
    placePiece() {
        // Detectar tipo de colisão para som apropriado
        const hasGroundCollision = this.hasGroundCollision();
        const hasPieceCollision = this.hasPieceCollision();
        
        // Tocar som baseado no tipo de colisão
        if (hasGroundCollision && hasPieceCollision) {
            this.sounds.land?.(); // Som de pouso normal
        } else if (hasGroundCollision) {
            this.sounds.land?.(); // Som de pouso no chão
        } else if (hasPieceCollision) {
            this.sounds.bounce?.(); // Som de ricochete em outras peças
        } else {
            this.sounds.land?.(); // Som padrão
        }
        
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const boardX = this.currentPiece.x + col;
                    const boardY = this.currentPiece.y + row;
                    
                    if (boardY >= 0) {
                        this.board[boardY][boardX] = this.currentPiece.color;
                    }
                }
            }
        }
        
        this.clearLines();
        this.spawnPiece();
    }
    
    hasGroundCollision() {
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const newY = this.currentPiece.y + row + 1;
                    if (newY >= this.BOARD_HEIGHT) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    
    hasPieceCollision() {
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const newX = this.currentPiece.x + col;
                    const newY = this.currentPiece.y + row + 1;
                    if (newY >= 0 && newY < this.BOARD_HEIGHT && this.board[newY] && this.board[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    
    clearLines() {
        let linesCleared = 0;
        const completedLines = [];
        
        // Encontrar linhas completas
        for (let row = this.BOARD_HEIGHT - 1; row >= 0; row--) {
            if (this.board[row].every(cell => cell !== 0)) {
                completedLines.push(row);
            }
        }
        
        if (completedLines.length > 0) {
            // Efeitos visuais para linhas completas
            this.createLineCompleteEffects(completedLines);
            
            // Aguardar animação antes de remover linhas
            setTimeout(() => {
                completedLines.forEach(row => {
                    this.board.splice(row, 1);
                    this.board.unshift(Array(this.BOARD_WIDTH).fill(0));
                });
                
                linesCleared = completedLines.length;
                this.updateScore(linesCleared);
                
                // Efeitos sonoros
                if (linesCleared === 4) {
                    this.sounds.tetris?.();
                    this.createComboEffect('TETRIS!');
                } else {
                    this.sounds.lineClear?.();
                }
                
                // Sistema de combo
                const now = Date.now();
                if (now - this.lastLineClearTime < 3000) {
                    this.comboCount++;
                    if (this.comboCount > 1) {
                        this.createComboEffect(`COMBO x${this.comboCount}!`);
                    }
                } else {
                    this.comboCount = 1;
                }
                this.lastLineClearTime = now;
                
            }, 600); // Duração da animação
        } else {
            this.comboCount = 0;
        }
    }
    
    createLineCompleteEffects(lines) {
        lines.forEach(row => {
            // Criar explosões
            for (let col = 0; col < this.BOARD_WIDTH; col++) {
                const x = col * this.BLOCK_SIZE + this.BLOCK_SIZE / 2;
                const y = row * this.BLOCK_SIZE + this.BLOCK_SIZE / 2;
                
                this.createExplosion(x, y);
                
                // Criar partículas
                for (let i = 0; i < 5; i++) {
                    this.createParticle(x, y, this.board[row][col], 1);
                }
            }
        });
        
        // Shake effect no canvas
        this.canvas.classList.add('canvas-shake');
        setTimeout(() => {
            this.canvas.classList.remove('canvas-shake');
        }, 300);
    }
    
    createExplosion(x, y) {
        const explosion = {
            x: x,
            y: y,
            time: 0,
            maxTime: 0.5
        };
        this.explosions.push(explosion);
    }
    
    createParticle(x, y, color, duration = 1) {
        const particle = {
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 100,
            vy: (Math.random() - 0.5) * 100 - 50,
            color: color,
            time: 0,
            maxTime: duration,
            size: Math.random() * 3 + 2
        };
        this.particles.push(particle);
    }
    
    createComboEffect(text) {
        const rect = this.canvas.getBoundingClientRect();
        const comboElement = document.createElement('div');
        comboElement.className = 'combo-effect';
        comboElement.textContent = text;
        comboElement.style.left = rect.left + rect.width / 2 + 'px';
        comboElement.style.top = rect.top + rect.height / 2 + 'px';
        
        document.body.appendChild(comboElement);
        
        setTimeout(() => {
            document.body.removeChild(comboElement);
        }, 1500);
    }
    
    createScoreBonus(points, x, y) {
        const rect = this.canvas.getBoundingClientRect();
        const bonusElement = document.createElement('div');
        bonusElement.className = 'score-bonus';
        bonusElement.textContent = `+${points}`;
        bonusElement.style.left = rect.left + x + 'px';
        bonusElement.style.top = rect.top + y + 'px';
        
        document.body.appendChild(bonusElement);
        
        setTimeout(() => {
            document.body.removeChild(bonusElement);
        }, 1000);
    }
    
    updateScore(linesCleared) {
        const baseScore = [0, 100, 300, 500, 800];
        const points = baseScore[linesCleared] * this.level;
        
        // Bonus por combo
        const comboBonus = this.comboCount > 1 ? points * (this.comboCount - 1) * 0.5 : 0;
        const totalPoints = points + comboBonus;
        
        this.score += totalPoints;
        this.lines += linesCleared;
        this.level = Math.floor(this.lines / 10) + 1;
        this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 50);
        
        // Efeito visual de pontuação
        if (totalPoints > 0) {
            const rect = this.canvas.getBoundingClientRect();
            this.createScoreBonus(totalPoints, rect.width / 2, rect.height / 4);
        }
        
        this.updateUI();
    }
    
    gameOver() {
        this.isGameOver = true;
        this.sounds.gameOver?.();
        
        // Efeito visual de game over
        this.createGameOverEffect();
        
        document.getElementById('final-score').textContent = this.score;
        document.getElementById('game-over-screen').style.display = 'block';
    }
    
    createGameOverEffect() {
        // Criar explosões em todo o tabuleiro
        for (let row = 0; row < this.BOARD_HEIGHT; row++) {
            for (let col = 0; col < this.BOARD_WIDTH; col++) {
                if (this.board[row][col]) {
                    setTimeout(() => {
                        const x = col * this.BLOCK_SIZE + this.BLOCK_SIZE / 2;
                        const y = row * this.BLOCK_SIZE + this.BLOCK_SIZE / 2;
                        this.createExplosion(x, y);
                        
                        for (let i = 0; i < 3; i++) {
                            this.createParticle(x, y, this.board[row][col], 2);
                        }
                    }, (row + col) * 50);
                }
            }
        }
    }
    
    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lines').textContent = this.lines;
    }
    
    togglePause() {
        this.isPaused = !this.isPaused;
    }
    
    restart() {
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.isGameOver = false;
        this.isPaused = false;
        this.dropTime = 0;
        this.dropInterval = 1000;
        this.comboCount = 0;
        this.lastLineClearTime = 0;
        
        // Limpar efeitos
        this.particles = [];
        this.explosions = [];
        this.scoreBonuses = [];
        
        this.initBoard();
        this.currentPiece = null;
        this.nextPiece = null;
        this.spawnPiece();
        this.updateUI();
        
        document.getElementById('game-over-screen').style.display = 'none';
    }
    
    draw() {
        // Limpar canvas
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Desenhar tabuleiro
        this.drawBoard();
        
        // Desenhar peça atual
        if (this.currentPiece) {
            this.drawPiece(this.currentPiece);
        }
        
        // Desenhar grade
        this.drawGrid();
        
        // Desenhar efeitos visuais
        this.drawEffects();
    }
    
    drawEffects() {
        const deltaTime = 1/60; // Assumindo 60 FPS
        
        // Desenhar explosões
        this.explosions = this.explosions.filter(explosion => {
            explosion.time += deltaTime;
            
            if (explosion.time < explosion.maxTime) {
                const progress = explosion.time / explosion.maxTime;
                const size = progress * 50;
                const alpha = 1 - progress;
                
                this.ctx.save();
                this.ctx.globalAlpha = alpha;
                this.ctx.fillStyle = `hsl(${60 - progress * 60}, 100%, 50%)`;
                this.ctx.beginPath();
                this.ctx.arc(explosion.x, explosion.y, size, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.restore();
                
                return true;
            }
            return false;
        });
        
        // Desenhar partículas
        this.particles = this.particles.filter(particle => {
            particle.time += deltaTime;
            particle.x += particle.vx * deltaTime;
            particle.y += particle.vy * deltaTime;
            particle.vy += 100 * deltaTime; // Gravidade
            
            if (particle.time < particle.maxTime) {
                const progress = particle.time / particle.maxTime;
                const alpha = 1 - progress;
                
                this.ctx.save();
                this.ctx.globalAlpha = alpha;
                this.ctx.fillStyle = particle.color;
                this.ctx.beginPath();
                this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.restore();
                
                return true;
            }
            return false;
        });
    }
    
    drawBoard() {
        for (let row = 0; row < this.BOARD_HEIGHT; row++) {
            for (let col = 0; col < this.BOARD_WIDTH; col++) {
                if (this.board[row][col]) {
                    this.ctx.fillStyle = this.board[row][col];
                    this.ctx.fillRect(
                        col * this.BLOCK_SIZE,
                        row * this.BLOCK_SIZE,
                        this.BLOCK_SIZE,
                        this.BLOCK_SIZE
                    );
                    this.ctx.strokeStyle = '#333';
                    this.ctx.strokeRect(
                        col * this.BLOCK_SIZE,
                        row * this.BLOCK_SIZE,
                        this.BLOCK_SIZE,
                        this.BLOCK_SIZE
                    );
                }
            }
        }
    }
    
    drawPiece(piece) {
        this.ctx.fillStyle = piece.color;
        
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.ctx.fillRect(
                        (piece.x + col) * this.BLOCK_SIZE,
                        (piece.y + row) * this.BLOCK_SIZE,
                        this.BLOCK_SIZE,
                        this.BLOCK_SIZE
                    );
                    this.ctx.strokeStyle = '#333';
                    this.ctx.strokeRect(
                        (piece.x + col) * this.BLOCK_SIZE,
                        (piece.y + row) * this.BLOCK_SIZE,
                        this.BLOCK_SIZE,
                        this.BLOCK_SIZE
                    );
                }
            }
        }
    }
    
    drawGrid() {
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 0.5;
        
        for (let i = 0; i <= this.BOARD_WIDTH; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(i * this.BLOCK_SIZE, 0);
            this.ctx.lineTo(i * this.BLOCK_SIZE, this.canvas.height);
            this.ctx.stroke();
        }
        
        for (let i = 0; i <= this.BOARD_HEIGHT; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * this.BLOCK_SIZE);
            this.ctx.lineTo(this.canvas.width, i * this.BLOCK_SIZE);
            this.ctx.stroke();
        }
    }
    
    drawNextPiece() {
        if (!this.nextPiece) return;
        
        // Redimensionar o canvas da próxima peça baseado no tamanho atual
        const nextCanvasSize = Math.min(80, this.BLOCK_SIZE * 4);
        this.nextCanvas.width = nextCanvasSize;
        this.nextCanvas.height = nextCanvasSize;
        
        this.nextCtx.fillStyle = '#000';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        
        const blockSize = Math.floor(nextCanvasSize / 6);
        const offsetX = (this.nextCanvas.width - this.nextPiece.shape[0].length * blockSize) / 2;
        const offsetY = (this.nextCanvas.height - this.nextPiece.shape.length * blockSize) / 2;
        
        this.nextCtx.fillStyle = this.nextPiece.color;
        
        for (let row = 0; row < this.nextPiece.shape.length; row++) {
            for (let col = 0; col < this.nextPiece.shape[row].length; col++) {
                if (this.nextPiece.shape[row][col]) {
                    this.nextCtx.fillRect(
                        offsetX + col * blockSize,
                        offsetY + row * blockSize,
                        blockSize,
                        blockSize
                    );
                    this.nextCtx.strokeStyle = '#333';
                    this.nextCtx.strokeRect(
                        offsetX + col * blockSize,
                        offsetY + row * blockSize,
                        blockSize,
                        blockSize
                    );
                }
            }
        }
    }
    
    gameLoop() {
        const now = Date.now();
        
        if (!this.isGameOver && !this.isPaused) {
            if (now - this.dropTime > this.dropInterval) {
                if (!this.movePiece(0, 1)) {
                    this.placePiece();
                }
                this.dropTime = now;
            }
        }
        
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
    
    // Métodos para comunicação com o backend
    async loadHighScores() {
        try {
            const response = await fetch('http://localhost:3000/scores');
            const scores = await response.json();
            this.displayHighScores(scores);
        } catch (error) {
            console.log('Backend não conectado, usando scores locais');
            this.displayHighScores([]);
        }
    }
    
    displayHighScores(scores) {
        const list = document.getElementById('high-scores-list');
        
        if (scores.length === 0) {
            list.innerHTML = '<li>Nenhuma pontuação ainda</li>';
            return;
        }
        
        list.innerHTML = scores.slice(0, 5).map(score => 
            `<li>${score.name}: ${score.score}</li>`
        ).join('');
    }
    
    async saveScore() {
        const name = document.getElementById('player-name').value.trim();
        if (!name) {
            alert('Por favor, digite seu nome!');
            return;
        }
        
        try {
            const response = await fetch('http://localhost:3000/scores', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: name,
                    score: this.score
                })
            });
            
            if (response.ok) {
                alert('Pontuação salva com sucesso!');
                this.loadHighScores();
            }
        } catch (error) {
            console.log('Erro ao salvar pontuação:', error);
            alert('Erro ao salvar pontuação. Backend não conectado.');
        }
        
        document.getElementById('player-name').value = '';
    }
    
    toggleAudio() {
        this.audioEnabled = !this.audioEnabled;
        const button = document.getElementById('audio-toggle');
        
        if (this.audioEnabled) {
            button.textContent = '🔊';
            button.classList.remove('muted');
            button.title = 'Desligar Som';
            
            // Recriar contexto de áudio se necessário
            if (!this.audioContext) {
                this.initAudio();
            }
        } else {
            button.textContent = '🔇';
            button.classList.add('muted');
            button.title = 'Ligar Som';
        }
    }
    
    // Sistema de Webcam e Gravação
    async toggleWebcam() {
        if (this.webcamEnabled) {
            this.stopWebcam();
        } else {
            await this.startWebcam();
        }
    }
    
    async startWebcam() {
        try {
            this.webcamStream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 },
                audio: true
            });
            
            const webcamVideo = document.getElementById('webcam-video');
            webcamVideo.srcObject = this.webcamStream;
            
            this.webcamEnabled = true;
            document.getElementById('webcam-toggle').classList.add('active');
            // Não mostrar mais o painel de gravação, apenas a webcam flutuante
            // document.getElementById('recording-panel').style.display = 'flex';
            
            this.createFloatingWebcam();
            
        } catch (error) {
            console.error('Erro ao acessar webcam:', error);
            alert('Não foi possível acessar a webcam. Verifique as permissões.');
        }
    }
    
    stopWebcam() {
        if (this.webcamStream) {
            this.webcamStream.getTracks().forEach(track => track.stop());
            this.webcamStream = null;
        }
        
        this.webcamEnabled = false;
        document.getElementById('webcam-toggle').classList.remove('active');
        // document.getElementById('recording-panel').style.display = 'none';
        
        if (this.floatingWebcam) {
            document.body.removeChild(this.floatingWebcam);
            this.floatingWebcam = null;
            this.playButton = null;
        }
        
        if (this.isRecording) {
            this.stopRecording();
        }
    }
    
    createFloatingWebcam() {
        if (this.floatingWebcam) {
            document.body.removeChild(this.floatingWebcam);
        }
        
        this.floatingWebcam = document.createElement('div');
        this.floatingWebcam.className = `floating-webcam size-${this.webcamSize}`;
        
        const video = document.createElement('video');
        video.srcObject = this.webcamStream;
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        
        // Criar controles minimalistas
        const controls = document.createElement('div');
        controls.className = 'webcam-mini-controls';
        
        // Botão de play/pause para gravação
        const playBtn = document.createElement('button');
        playBtn.className = 'mini-control-btn play-btn';
        playBtn.innerHTML = '▶️';
        playBtn.title = 'Iniciar/Parar Gravação';
        playBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleRecording();
        });
        
        // Botão de movimento (joystick)
        const moveBtn = document.createElement('button');
        moveBtn.className = 'mini-control-btn move-btn';
        moveBtn.innerHTML = '🎮';
        moveBtn.title = 'Mover Posição';
        moveBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleWebcamPosition();
        });
        
        // Botão de fechar webcam
        const closeBtn = document.createElement('button');
        closeBtn.className = 'mini-control-btn close-btn';
        closeBtn.innerHTML = '✖️';
        closeBtn.title = 'Fechar Webcam';
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.stopWebcam();
        });
        
        controls.appendChild(playBtn);
        controls.appendChild(moveBtn);
        controls.appendChild(closeBtn);
        
        this.floatingWebcam.appendChild(video);
        this.floatingWebcam.appendChild(controls);
        document.body.appendChild(this.floatingWebcam);
        
        // Posicionar webcam baseado na posição selecionada
        this.positionWebcam();
        
        this.makeWebcamDraggable();
        
        // Armazenar referência aos botões para atualização
        this.playButton = playBtn;
    }
    
    toggleRecording() {
        if (this.isRecording) {
            this.stopRecording();
        } else {
            this.startRecording();
        }
    }
    
    updatePlayButton() {
        if (this.playButton) {
            if (this.isRecording) {
                this.playButton.innerHTML = '⏹️';
                this.playButton.title = 'Parar Gravação';
                this.playButton.classList.add('recording');
            } else {
                this.playButton.innerHTML = '▶️';
                this.playButton.title = 'Iniciar Gravação';
                this.playButton.classList.remove('recording');
            }
        }
    }
    
    positionWebcam() {
        const margin = 20;
        let x, y;
        
        // Aguardar o elemento estar no DOM para obter dimensões
        setTimeout(() => {
            const webcamWidth = this.floatingWebcam.offsetWidth;
            const webcamHeight = this.floatingWebcam.offsetHeight;
            
            switch (this.webcamPosition) {
                case 'bottom-left':
                    x = margin;
                    y = window.innerHeight - webcamHeight - margin;
                    break;
                case 'bottom-right':
                    x = window.innerWidth - webcamWidth - margin;
                    y = window.innerHeight - webcamHeight - margin;
                    break;
                case 'top-left':
                    x = margin;
                    y = margin;
                    break;
                case 'top-right':
                    x = window.innerWidth - webcamWidth - margin;
                    y = margin;
                    break;
                default:
                    x = margin;
                    y = window.innerHeight - webcamHeight - margin;
            }
            
            this.webcamCoords = { x, y };
            this.floatingWebcam.style.left = x + 'px';
            this.floatingWebcam.style.top = y + 'px';
        }, 100);
    }
    
    makeWebcamDraggable() {
        let isDragging = false;
        let startX, startY, initialX, initialY;
        
        this.floatingWebcam.addEventListener('mousedown', (e) => {
            // Não iniciar drag se clicou em um botão de controle
            if (e.target.classList.contains('mini-control-btn')) return;
            
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            initialX = this.webcamCoords.x;
            initialY = this.webcamCoords.y;
            this.floatingWebcam.style.cursor = 'grabbing';
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            
            this.webcamCoords.x = Math.max(0, Math.min(window.innerWidth - this.floatingWebcam.offsetWidth, initialX + deltaX));
            this.webcamCoords.y = Math.max(0, Math.min(window.innerHeight - this.floatingWebcam.offsetHeight, initialY + deltaY));
            
            this.floatingWebcam.style.left = this.webcamCoords.x + 'px';
            this.floatingWebcam.style.top = this.webcamCoords.y + 'px';
        });
        
        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                this.floatingWebcam.style.cursor = 'move';
            }
        });
        
        // Mostrar controles por 3 segundos ao criar a webcam
        if (this.floatingWebcam) {
            const controls = this.floatingWebcam.querySelector('.webcam-mini-controls');
            if (controls) {
                controls.style.opacity = '1';
                controls.style.transform = 'translateX(-50%) translateY(0)';
                setTimeout(() => {
                    if (window.innerWidth > 768) { // Apenas no desktop
                        controls.style.opacity = '';
                        controls.style.transform = '';
                    }
                }, 3000);
            }
        }
    }
    
    cycleWebcamSize() {
        const sizes = ['small', 'medium', 'large'];
        const currentIndex = sizes.indexOf(this.webcamSize);
        this.webcamSize = sizes[(currentIndex + 1) % sizes.length];
        
        if (this.floatingWebcam) {
            this.floatingWebcam.className = `floating-webcam size-${this.webcamSize}`;
        }
        
        const container = document.querySelector('.webcam-container');
        container.className = `webcam-container size-${this.webcamSize}`;
    }
    
    toggleWebcamPosition() {
        const positions = ['bottom-left', 'bottom-right', 'top-left', 'top-right'];
        const currentIndex = positions.indexOf(this.webcamPosition);
        this.webcamPosition = positions[(currentIndex + 1) % positions.length];
        
        if (this.floatingWebcam) {
            this.positionWebcam();
        }
    }
    
    async startScreenRecording() {
        try {
            // Capturar tela
            this.screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: { mediaSource: 'screen' },
                audio: true
            });
            
            // Combinar streams se webcam estiver ativa
            if (this.webcamEnabled && this.webcamStream) {
                this.combinedStream = this.combineStreams(this.screenStream, this.webcamStream);
            } else {
                this.combinedStream = this.screenStream;
            }
            
            this.startRecording();
            
        } catch (error) {
            console.error('Erro ao capturar tela:', error);
            alert('Não foi possível capturar a tela. Verifique as permissões.');
        }
    }
    
    combineStreams(screenStream, webcamStream) {
        // Para simplificar, vamos usar apenas o stream da tela
        // Em uma implementação mais avançada, poderíamos usar canvas para combinar os streams
        return screenStream;
    }
    
    startRecording() {
        if (!this.combinedStream && !this.screenStream) {
            alert('Inicie a captura de tela primeiro!');
            return;
        }
        
        const stream = this.combinedStream || this.screenStream;
        
        this.mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'video/webm;codecs=vp9'
        });
        
        this.recordedChunks = [];
        
        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };
        
        this.mediaRecorder.onstop = () => {
            this.createDownloadLink();
        };
        
        this.mediaRecorder.start(1000); // Grava chunks a cada segundo
        this.isRecording = true;
        this.recordingStartTime = Date.now();
        
        // Atualizar UI
        document.getElementById('recording-indicator').classList.add('recording-on');
        document.getElementById('recording-text').textContent = 'Gravando';
        document.getElementById('start-recording').disabled = true;
        document.getElementById('stop-recording').disabled = false;
        document.getElementById('screen-record').classList.add('active');
        
        // Atualizar botão da webcam flutuante
        this.updatePlayButton();
        
        this.startRecordingTimer();
    }
    
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
        }
        
        if (this.screenStream) {
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
        }
        
        this.isRecording = false;
        this.combinedStream = null;
        
        // Atualizar UI
        document.getElementById('recording-indicator').classList.remove('recording-on');
        document.getElementById('recording-text').textContent = 'Parado';
        document.getElementById('start-recording').disabled = false;
        document.getElementById('stop-recording').disabled = true;
        document.getElementById('screen-record').classList.remove('active');
        
        // Atualizar botão da webcam flutuante
        this.updatePlayButton();
        
        this.stopRecordingTimer();
    }
    
    startRecordingTimer() {
        this.recordingTimer = setInterval(() => {
            const elapsed = Date.now() - this.recordingStartTime;
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            document.getElementById('recording-time').textContent = 
                `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }, 1000);
    }
    
    stopRecordingTimer() {
        if (this.recordingTimer) {
            clearInterval(this.recordingTimer);
            this.recordingTimer = null;
        }
        document.getElementById('recording-time').textContent = '00:00';
    }
    
    createDownloadLink() {
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        
        // Mostrar botão de download
        const downloadBtn = document.getElementById('download-recording');
        downloadBtn.style.display = 'flex';
        downloadBtn.onclick = () => {
            const a = document.createElement('a');
            a.href = url;
            a.download = `tetris-gameplay-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`;
            a.click();
            URL.revokeObjectURL(url);
            downloadBtn.style.display = 'none';
        };
    }
    
    downloadRecording() {
        // Esta função é chamada pelo botão de download
        // A lógica real está no createDownloadLink
    }
}

// Inicializar o jogo quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    new TetrisGame();
});