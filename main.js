const BLACK = 0, WHITE = 1, EMPTY = -1, BOARD_SIZE = 8;
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const logEl = document.getElementById('log');
const infoEl = document.getElementById('info');
const btnBlack = document.getElementById('btn-black');
const btnWhite = document.getElementById('btn-white');

let game = null;
let humanColor = null;
let aiColor = null;
let aiWorker = null;
let currentTurnCount = 0;

function appendLog(text) {
    logEl.value += text;
    logEl.scrollTop = logEl.scrollHeight;
}

class OthelloGame {
    constructor() {
        this.board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(EMPTY));
        this.board[3][3] = WHITE; this.board[4][4] = WHITE;
        this.board[3][4] = BLACK; this.board[4][3] = BLACK;
        this.currentTurn = BLACK;
    }

    getOpponent(player) { return player === BLACK ? WHITE : BLACK; }
    isOnBoard(r, c) { return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE; }

    getFlippableDiscs(r, c, player) {
        if (this.board[r][c] !== EMPTY) return [];
        const opponent = this.getOpponent(player);
        const flippable = [];
        const directions = [[-1,-1], [-1,0], [-1,1], [0,-1], [0,1], [1,-1], [1,0], [1,1]];

        for (let [dr, dc] of directions) {
            let nr = r + dr, nc = c + dc;
            let tempFlips = [];
            while (this.isOnBoard(nr, nc) && this.board[nr][nc] === opponent) {
                tempFlips.push([nr, nc]);
                nr += dr; nc += dc;
            }
            if (this.isOnBoard(nr, nc) && this.board[nr][nc] === player && tempFlips.length > 0) {
                flippable.push(...tempFlips);
            }
        }
        return flippable;
    }

    getLegalMoves(player) {
        const moves = [];
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (this.getFlippableDiscs(r, c, player).length > 0) moves.push([r, c]);
            }
        }
        return moves;
    }

    applyMove(r, c, player) {
        if (r === -1 && c === -1) {
            this.currentTurn = this.getOpponent(this.currentTurn);
            return true;
        }
        const flips = this.getFlippableDiscs(r, c, player);
        if (flips.length === 0) return false;

        this.board[r][c] = player;
        for (let [fr, fc] of flips) this.board[fr][fc] = player;
        this.currentTurn = this.getOpponent(this.currentTurn);
        return true;
    }

    countDiscs() {
        let b = 0, w = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (this.board[r][c] === BLACK) b++;
                else if (this.board[r][c] === WHITE) w++;
            }
        }
        return [b, w];
    }
}

function initSystem() {
    aiWorker = new Worker('worker.js');
    
    aiWorker.onmessage = function(e) {
        if (e.data.type === 'ready') {
            infoEl.innerText = "手番を選択して開始してください";
            btnBlack.disabled = false;
            btnWhite.disabled = false;
        } else if (e.data.type === 'log') {
            appendLog(e.data.text);
        } else if (e.data.type === 'result') {
            handleAiMove(e.data.move);
        }
    };
    drawBoard();
}

function startGame(color) {
    game = new OthelloGame();
    humanColor = color;
    aiColor = color === BLACK ? WHITE : BLACK;
    currentTurnCount = 0;
    
    logEl.value = "--- ゲーム開始 ---\n";
    updateGUI();
    checkTurn();
}

function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "black";
    for (let i = 1; i < BOARD_SIZE; i++) {
        ctx.beginPath(); ctx.moveTo(i * 50, 0); ctx.lineTo(i * 50, 400); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * 50); ctx.lineTo(400, i * 50); ctx.stroke();
    }
}

function updateGUI() {
    drawBoard();
    if (!game) return;

    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (game.board[r][c] !== EMPTY) {
                ctx.fillStyle = game.board[r][c] === BLACK ? "black" : "white";
                ctx.beginPath(); ctx.arc(c * 50 + 25, r * 50 + 25, 20, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    if (game.currentTurn === humanColor) {
        ctx.fillStyle = "rgba(241, 196, 15, 0.7)";
        for (let [r, c] of game.getLegalMoves(humanColor)) {
            ctx.beginPath(); ctx.arc(c * 50 + 25, r * 50 + 25, 5, 0, Math.PI * 2); ctx.fill();
        }
    }

    const [b, w] = game.countDiscs();
    const turnText = game.currentTurn === humanColor ? "人間の手番" : "AI思考中...";
    const colorText = game.currentTurn === BLACK ? "黒" : "白";
    infoEl.innerText = `黒: ${b}  白: ${w} | ${turnText} (${colorText})`;
}

function checkTurn() {
    const legalMoves = game.getLegalMoves(game.currentTurn);
    const opponentMoves = game.getLegalMoves(game.getOpponent(game.currentTurn));

    if (legalMoves.length === 0 && opponentMoves.length === 0) {
        const [b, w] = game.countDiscs();
        let msg = `終局！ 黒: ${b} 対 白: ${w}\n`;
        msg += b > w ? "黒の勝ち！" : w > b ? "白の勝ち！" : "引き分け！";
        setTimeout(() => alert(msg), 100);
        return;
    }

    if (legalMoves.length === 0) {
        game.applyMove(-1, -1, game.currentTurn);
        updateGUI();
        checkTurn();
        return;
    }

    if (game.currentTurn === aiColor) {
        appendLog(`\n[AIのターン開始 - 合法手数: ${legalMoves.length}]\n`);
        
        let boardStr = "";
        for(let r=0; r<8; r++) {
            for(let c=0; c<8; c++) {
                boardStr += game.board[r][c] === BLACK ? "0" : game.board[r][c] === WHITE ? "1" : ".";
            }
        }
        
        aiWorker.postMessage({
            type: 'compute',
            myId: aiColor === BLACK ? 0 : 1,
            boardStr: boardStr,
            turn: Math.floor(currentTurnCount / 2)
        });
    }
}

function handleAiMove(moveIndex) {
    let r = -1, c = -1;
    if (moveIndex !== -1) {
        r = Math.floor(moveIndex / 8);
        c = moveIndex % 8;
    }
    
    appendLog(`-> AIの最終決定手: ${moveIndex === -1 ? 'pass' : String.fromCharCode(97 + c) + (r + 1)}\n`);
    
    if (game.applyMove(r, c, aiColor)) {
        currentTurnCount++;
        updateGUI();
        checkTurn();
    }
}

canvas.addEventListener('click', (e) => {
    if (!game || game.currentTurn !== humanColor) return;
    const rect = canvas.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / 50);
    const r = Math.floor((e.clientY - rect.top) / 50);

    if (game.applyMove(r, c, humanColor)) {
        appendLog(`\n[人間のターン終了 - 着手: ${String.fromCharCode(97 + c) + (r + 1)}]\n`);
        currentTurnCount++;
        updateGUI();
        checkTurn();
    }
});

btnBlack.addEventListener('click', () => startGame(BLACK));
btnWhite.addEventListener('click', () => startGame(WHITE));

initSystem();