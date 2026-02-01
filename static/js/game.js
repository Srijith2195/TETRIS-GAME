class TetrisGame {
    constructor() {
        this.gameBoard = document.getElementById('game-board');
        this.nextPiece = document.getElementById('next-piece');
        this.scoreElement = document.getElementById('score');
        this.levelElement = document.getElementById('level');
        this.linesElement = document.getElementById('lines');
        this.gameOverElement = document.getElementById('game-over');
        this.finalScoreElement = document.getElementById('final-score');
        
        this.gameState = null;
        this.gameRunning = false;
        this.gamePaused = false;
        this.dropInterval = null;
        this.dropSpeed = 1000; // ms
        
        this.initBoard();
        this.bindEvents();
        this.startGame();
    }
    
    initBoard() {
        // Create 20x10 grid for main board
        this.gameBoard.innerHTML = '';
        for (let i = 0; i < 200; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${Math.floor(i / 10)}-${i % 10}`;
            this.gameBoard.appendChild(cell);
        }
        
        // Create 4x4 grid for next piece preview
        this.nextPiece.innerHTML = '';
        for (let i = 0; i < 16; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            this.nextPiece.appendChild(cell);
        }
    }
    
    bindEvents() {
        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            if (!this.gameRunning || this.gamePaused) return;
            
            switch(e.key) {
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
                    e.preventDefault();
                    this.rotatePiece();
                    break;
                case ' ':
                    e.preventDefault();
                    this.hardDrop();
                    break;
                case 'p':
                case 'P':
                    e.preventDefault();
                    this.togglePause();
                    break;
            }
        });
        
        // Button events
        document.getElementById('new-game-btn').addEventListener('click', () => {
            this.newGame();
        });
        
        document.getElementById('pause-btn').addEventListener('click', () => {
            this.togglePause();
        });
        
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.newGame();
        });
    }
    
    async startGame() {
        await this.updateGameState();
        this.gameRunning = true;
        this.scheduleDrop();
    }
    
    async updateGameState() {
        try {
            const response = await fetch('/api/game_state');
            this.gameState = await response.json();
            this.renderBoard();
            this.renderNextPiece();
            this.updateStats();
            
            if (this.gameState.game_over) {
                this.gameOver();
            }
        } catch (error) {
            console.error('Error updating game state:', error);
        }
    }
    
    renderBoard() {
        // Clear all filled cells
        document.querySelectorAll('.cell.filled').forEach(cell => {
            cell.classList.remove('filled');
            cell.style.backgroundColor = '';
        });
        
        // Fill cells based on board state
        for (let row = 0; row < 20; row++) {
            for (let col = 0; col < 10; col++) {
                const color = this.gameState.board[row][col];
                if (color) {
                    const cell = document.getElementById(`cell-${row}-${col}`);
                    cell.classList.add('filled');
                    cell.style.backgroundColor = color;
                }
            }
        }
    }
    
    renderNextPiece() {
        // Clear next piece preview
        this.nextPiece.querySelectorAll('.cell').forEach(cell => {
            cell.classList.remove('filled');
            cell.style.backgroundColor = '';
        });
        
        // Draw next piece
        const shape = this.gameState.next_piece.shape;
        const color = this.gameState.next_piece.color;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    // Center the piece in the 4x4 grid
                    const offsetRow = Math.floor((4 - shape.length) / 2);
                    const offsetCol = Math.floor((4 - shape[0].length) / 2);
                    const index = (row + offsetRow) * 4 + (col + offsetCol);
                    const cell = this.nextPiece.children[index];
                    if (cell) {
                        cell.classList.add('filled');
                        cell.style.backgroundColor = color;
                    }
                }
            }
        }
    }
    
    updateStats() {
        this.scoreElement.textContent = this.gameState.score;
        this.levelElement.textContent = this.gameState.level;
        this.linesElement.textContent = this.gameState.lines_cleared;
        
        // Update drop speed based on level
        this.dropSpeed = Math.max(100, 1000 - (this.gameState.level - 1) * 100);
    }
    
    async movePiece(dx, dy) {
        try {
            const response = await fetch('/api/move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ dx, dy })
            });
            
            const result = await response.json();
            if (result.success) {
                await this.updateGameState();
                if (result.placed) {
                    // Piece was placed, update immediately
                    this.scheduleDrop();
                }
            }
        } catch (error) {
            console.error('Error moving piece:', error);
        }
    }
    
    async rotatePiece() {
        try {
            const response = await fetch('/api/rotate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            const result = await response.json();
            if (result.success) {
                await this.updateGameState();
            }
        } catch (error) {
            console.error('Error rotating piece:', error);
        }
    }
    
    async hardDrop() {
        try {
            const response = await fetch('/api/hard_drop', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            const result = await response.json();
            if (result.success) {
                await this.updateGameState();
                this.scheduleDrop();
            }
        } catch (error) {
            console.error('Error hard dropping:', error);
        }
    }
    
    scheduleDrop() {
        if (this.dropInterval) {
            clearInterval(this.dropInterval);
        }
        
        if (this.gameRunning && !this.gamePaused) {
            this.dropInterval = setInterval(() => {
                this.movePiece(0, 1);
            }, this.dropSpeed);
        }
    }
    
    togglePause() {
        this.gamePaused = !this.gamePaused;
        const pauseBtn = document.getElementById('pause-btn');
        
        if (this.gamePaused) {
            pauseBtn.textContent = 'Resume';
            clearInterval(this.dropInterval);
        } else {
            pauseBtn.textContent = 'Pause';
            this.scheduleDrop();
        }
    }
    
    async newGame() {
        try {
            const response = await fetch('/api/new_game', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            const result = await response.json();
            if (result.success) {
                this.gameOverElement.style.display = 'none';
                this.gameRunning = true;
                this.gamePaused = false;
                document.getElementById('pause-btn').textContent = 'Pause';
                this.initBoard();
                await this.updateGameState();
                this.scheduleDrop();
            }
        } catch (error) {
            console.error('Error starting new game:', error);
        }
    }
    
    gameOver() {
        this.gameRunning = false;
        clearInterval(this.dropInterval);
        this.finalScoreElement.textContent = this.gameState.score;
        this.gameOverElement.style.display = 'flex';
    }
}

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new TetrisGame();
});