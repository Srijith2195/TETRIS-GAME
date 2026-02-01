from flask import Flask, render_template, jsonify, request
import random
import json

app = Flask(__name__)

# Tetris game constants
BOARD_WIDTH = 10
BOARD_HEIGHT = 20
SHAPES = [
    [[1, 1, 1, 1]],  # I
    [[1, 1], [1, 1]],  # O
    [[0, 1, 0], [1, 1, 1]],  # T
    [[0, 1, 1], [1, 1, 0]],  # S
    [[1, 1, 0], [0, 1, 1]],  # Z
    [[1, 0, 0], [1, 1, 1]],  # J
    [[0, 0, 1], [1, 1, 1]]   # L
]

COLORS = [
    "#00f0f0",  # Cyan (I)
    "#f0f000",  # Yellow (O)
    "#a000f0",  # Purple (T)
    "#00f000",  # Green (S)
    "#f00000",  # Red (Z)
    "#0000f0",  # Blue (J)
    "#f0a000"   # Orange (L)
]

class TetrisPiece:
    def __init__(self, shape_idx):
        self.shape = SHAPES[shape_idx]
        self.color = COLORS[shape_idx]
        self.x = BOARD_WIDTH // 2 - len(self.shape[0]) // 2
        self.y = 0
        self.rotation = 0

    def rotate(self):
        # Transpose and reverse rows to rotate 90 degrees clockwise
        rows = len(self.shape)
        cols = len(self.shape[0])
        rotated = [[0 for _ in range(rows)] for _ in range(cols)]
        for r in range(rows):
            for c in range(cols):
                rotated[c][rows - 1 - r] = self.shape[r][c]
        return rotated

class TetrisGame:
    def __init__(self):
        self.board = [[0 for _ in range(BOARD_WIDTH)] for _ in range(BOARD_HEIGHT)]
        self.current_piece = self.new_piece()
        self.next_piece = self.new_piece()
        self.game_over = False
        self.score = 0
        self.level = 1
        self.lines_cleared = 0

    def new_piece(self):
        shape_idx = random.randint(0, len(SHAPES) - 1)
        return TetrisPiece(shape_idx)

    def valid_position(self, piece, x, y, shape=None):
        if shape is None:
            shape = piece.shape
        
        for r, row in enumerate(shape):
            for c, cell in enumerate(row):
                if cell:
                    new_x, new_y = x + c, y + r
                    if (new_x < 0 or new_x >= BOARD_WIDTH or 
                        new_y >= BOARD_HEIGHT or 
                        (new_y >= 0 and self.board[new_y][new_x])):
                        return False
        return True

    def place_piece(self):
        for r, row in enumerate(self.current_piece.shape):
            for c, cell in enumerate(row):
                if cell:
                    self.board[self.current_piece.y + r][self.current_piece.x + c] = self.current_piece.color
        self.clear_lines()
        self.current_piece = self.next_piece
        self.next_piece = self.new_piece()
        
        if not self.valid_position(self.current_piece, self.current_piece.x, self.current_piece.y):
            self.game_over = True

    def clear_lines(self):
        lines_to_clear = []
        for r in range(BOARD_HEIGHT):
            if all(self.board[r]):
                lines_to_clear.append(r)
        
        for line in lines_to_clear:
            del self.board[line]
            self.board.insert(0, [0 for _ in range(BOARD_WIDTH)])
        
        # Update score and level
        if lines_to_clear:
            self.lines_cleared += len(lines_to_clear)
            self.score += [100, 300, 500, 800][min(len(lines_to_clear) - 1, 3)] * self.level
            self.level = self.lines_cleared // 10 + 1

    def move(self, dx, dy):
        if not self.game_over and self.valid_position(self.current_piece, self.current_piece.x + dx, self.current_piece.y + dy):
            self.current_piece.x += dx
            self.current_piece.y += dy
            return True
        return False

    def rotate_piece(self):
        if not self.game_over:
            rotated_shape = self.current_piece.rotate()
            if self.valid_position(self.current_piece, self.current_piece.x, self.current_piece.y, rotated_shape):
                self.current_piece.shape = rotated_shape
                return True
        return False

    def hard_drop(self):
        if not self.game_over:
            while self.move(0, 1):
                pass
            self.place_piece()
            return True
        return False

    def get_board_state(self):
        # Create a copy of the board with current piece
        board_state = [row[:] for row in self.board]
        
        # Add current piece to board state
        if not self.game_over:
            for r, row in enumerate(self.current_piece.shape):
                for c, cell in enumerate(row):
                    if cell:
                        board_y = self.current_piece.y + r
                        board_x = self.current_piece.x + c
                        if 0 <= board_y < BOARD_HEIGHT and 0 <= board_x < BOARD_WIDTH:
                            board_state[board_y][board_x] = self.current_piece.color
        
        return board_state

# Global game instance
game = TetrisGame()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/game_state')
def get_game_state():
    return jsonify({
        'board': game.get_board_state(),
        'current_piece': {
            'shape': game.current_piece.shape,
            'color': game.current_piece.color,
            'x': game.current_piece.x,
            'y': game.current_piece.y
        },
        'next_piece': {
            'shape': game.next_piece.shape,
            'color': game.next_piece.color
        },
        'game_over': game.game_over,
        'score': game.score,
        'level': game.level,
        'lines_cleared': game.lines_cleared
    })

@app.route('/api/move', methods=['POST'])
def move_piece():
    data = request.json
    dx = data.get('dx', 0)
    dy = data.get('dy', 0)
    
    if game.move(dx, dy):
        if dy == 1:  # If it was a down move and successful, don't place piece yet
            pass
        return jsonify({'success': True})
    
    # If down move failed, place the piece
    if dy == 1:
        game.place_piece()
        return jsonify({'success': True, 'placed': True})
    
    return jsonify({'success': False})

@app.route('/api/rotate', methods=['POST'])
def rotate_piece():
    success = game.rotate_piece()
    return jsonify({'success': success})

@app.route('/api/hard_drop', methods=['POST'])
def hard_drop():
    success = game.hard_drop()
    return jsonify({'success': success})

@app.route('/api/new_game', methods=['POST'])
def new_game():
    global game
    game = TetrisGame()
    return jsonify({'success': True})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)