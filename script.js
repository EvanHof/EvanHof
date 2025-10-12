
// Initialize Firebase??
//const app = initializeApp(firebaseConfig);
//const analytics = getAnalytics(app);

// --- Global Variables ---
let gameState = {};
let selectedLetters = [];
const AI_PLAYER_ID = 'AI_PLAYER';
let timerInterval;
const DICTIONARY = new Set(dictionary.map(word => word.toUpperCase()));

// --- UI Elements ---
const appContainer = document.getElementById('app-container');
const lobbySection = document.getElementById('lobby-section');
const gameSection = document.getElementById('game-section');
const yourGridEl = document.getElementById('your-grid');
const opponentGridEl = document.getElementById('opponent-grid');
const gameIdDisplay = document.getElementById('game-id-display');
const letterSelectionContainer = document.getElementById('letter-selection-container');
const statusMessageEl = document.getElementById('status-message');
const placementStatusEl = document.getElementById('placement-status');
const turnStatusEl = document.getElementById('turn-status');
const timerDisplayEl = document.getElementById('timer-display');
const modal = document.getElementById('modal');
const modalMessageEl = document.getElementById('modal-message');
const modalCloseBtn = document.getElementById('modal-close-btn');
const yourLettersDisplay = document.getElementById('your-letters-display');
const opponentLettersDisplay = document.getElementById('opponent-letters-display');
const debugModeBtn = document.getElementById('debug-mode-btn');
const finalScoreEl = document.getElementById('final-score');

// --- Modal Functions ---
const showModal = (message) => {
    modalMessageEl.textContent = message;
    modal.style.display = 'block';
};

modalCloseBtn.onclick = () => {
    modal.style.display = 'none';
};

window.onclick = (event) => {
    if (event.target == modal) {
        modal.style.display = 'none';
    }
};


// New function to create a game against an AI
document.getElementById('create-ai-game-btn').onclick = () => {
    lobbySection.classList.add('hidden');
    gameSection.classList.remove('hidden');
    startLocalAiGame();
};

const startLocalAiGame = () => {
    gameState = {
        status: 'in-progress',
        gameMode: 'AI',
        board: {
            player1: Array(25).fill(null),
            player2: Array(25).fill(null),
        },
        currentTurn: 0,
        turnLetters: [null, null],
        timerStartAt: null,
        wildLettersPlacedCount: 0,
        debugMode: false,
    };
    updateGame();
};

const updateGame = () => {
    if (gameState.status === 'completed') {
        statusMessageEl.textContent = "Game over! Ready for scoring.";
        renderGrids(gameState.board, true); // Render both grids
        getAndDisplayScores(gameState);
        return;
    }

    const lettersToPlace = Array.isArray(gameState.turnLetters) ? gameState.turnLetters : [null, null];
    renderGrids(gameState.board, gameState.debugMode);
    updateTurnStatus(gameState);
    updateLetterSelectionUI(gameState);

    const player1Letter = lettersToPlace[0];
    const player2Letter = lettersToPlace[1];

    // Update the visual display of selected letters
    yourLettersDisplay.textContent = player1Letter || '';
    opponentLettersDisplay.textContent = player2Letter || '';

    const bothSelected = player1Letter !== null && player2Letter !== null;

    // Start or update timer
    clearTimer();
    if (gameState.status === 'in-progress' && gameState.timerStartAt) {
        startTimer(gameState.timerStartAt, gameState);
    }

     // Handle letter placement status and logic
    if (gameState.currentTurn < 12 && bothSelected && Array.isArray(lettersToPlace) && lettersToPlace.every(letter => letter !== null)) {
        placementStatusEl.textContent = `Letters to place: ${lettersToPlace.join(', ')}`;
    } else if (gameState.currentTurn === 12 && bothSelected) {
        placementStatusEl.textContent = `Wild Letter to place: ${lettersToPlace.join(', ')}`;
    }
     else {
        placementStatusEl.textContent = '';
    }
};

// --- Word Scoring Helper Functions ---
const checkWordsInSequence = (sequence) => {
    const str = sequence.join('');

    // Check for 5-letter word
    if (DICTIONARY.has(str)) return str;

    // Check for 4-letter words
    for (let i = 0; i <= 1; i++) {
        const sub = str.substring(i, i + 4);
        if (DICTIONARY.has(sub)) return sub;
    }

    // Check for 3-letter words
    for (let i = 0; i <= 2; i++) {
        const sub = str.substring(i, i + 3);
        if (DICTIONARY.has(sub)) return sub;
    }

    return null;
};

const getWordsFromBoard = (board) => {
    const foundWords = [];

    // Rows
    for (let i = 0; i < 5; i++) {
        const row = board.slice(i * 5, (i * 5) + 5);
        foundWords.push({ type: `Row ${i + 1}`, word: checkWordsInSequence(row) });
    }

    // Columns
    for (let i = 0; i < 5; i++) {
        const column = [];
        for (let j = 0; j < 5; j++) {
            column.push(board[j * 5 + i]);
        }
        foundWords.push({ type: `Column ${i + 1}`, word: checkWordsInSequence(column) });
    }

    // Diagonals (Top-Left to Bottom-Right)
    const diag1 = [board[0], board[6], board[12], board[18], board[24]];
    foundWords.push({ type: `Diagonal 1`, word: checkWordsInSequence(diag1) });

    // Diagonals (Bottom-Left to Top-Right)
    const diag2 = [board[20], board[16], board[12], board[8], board[4]];
    foundWords.push({ type: `Diagonal 2`, word: checkWordsInSequence(diag2) });

    return foundWords;
};


// --- AI Logic Functions ---
const aiSelectLetter = () => {
    // A string of letters weighted by their frequency in English
    const letterFrequencies = "EEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ";
    const randomLetter = letterFrequencies[Math.floor(Math.random() * letterFrequencies.length)];

    gameState.turnLetters[1] = randomLetter;
    updateGame();
};

const aiPlaceLetters = () => {
    const aiBoard = gameState.board.player2;
    const lettersToPlace = [gameState.turnLetters[1], gameState.turnLetters[0]];
    const emptyIndices = aiBoard.map((val, idx) => val === null ? idx : null).filter(val => val !== null);

    if (emptyIndices.length < 2) {
        console.error("Not enough empty spaces for AI to place letters.");
        return;
    }

    let bestScore = -1;
    let bestPlacement = [];

    // Iterate through all pairs of empty cells
    for (let i = 0; i < emptyIndices.length; i++) {
        for (let j = i + 1; j < emptyIndices.length; j++) {
            const tempBoard = [...aiBoard];
            const idx1 = emptyIndices[i];
            const idx2 = emptyIndices[j];

            // Try placing letter1 at idx1 and letter2 at idx2
            tempBoard[idx1] = lettersToPlace[0];
            tempBoard[idx2] = lettersToPlace[1];
            let words = getWordsFromBoard(tempBoard);
            let score = words.reduce((sum, item) => sum + (item.word ? item.word.length * item.word.length : 0), 0);

            if (score > bestScore) {
                bestScore = score;
                bestPlacement = [idx1, idx2];
            }

            // Try placing letter1 at idx2 and letter2 at idx1
            tempBoard[idx1] = lettersToPlace[1];
            tempBoard[idx2] = lettersToPlace[0];
            words = getWordsFromBoard(tempBoard);
            score = words.reduce((sum, item) => sum + (item.word ? item.word.length * item.word.length : 0), 0);

            if (score > bestScore) {
                bestScore = score;
                bestPlacement = [idx2, idx1];
            }
        }
    }

    const updatedBoard = [...aiBoard];
    if (bestPlacement.length === 2) {
        updatedBoard[bestPlacement[0]] = lettersToPlace[0];
        updatedBoard[bestPlacement[1]] = lettersToPlace[1];
    } else {
        // Fallback to random placement if no good placement is found
        updatedBoard[emptyIndices[0]] = lettersToPlace[0];
        updatedBoard[emptyIndices[1]] = lettersToPlace[1];
    }

    gameState.board.player2 = updatedBoard;
    gameState.currentTurn++;
    gameState.turnLetters = [null, null];
    updateGame();
};

const aiPlaceWildLetter = () => {
    const aiBoard = gameState.board.player2;
    const emptyIndex = aiBoard.findIndex(val => val === null);

    if (emptyIndex === -1) {
        console.error("AI: No empty space for wild letter.");
        return;
    }

    let bestLetter = 'A';
    let bestScore = -1;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    for (const letter of alphabet) {
        const tempBoard = [...aiBoard];
        tempBoard[emptyIndex] = letter;
        const words = getWordsFromBoard(tempBoard);
        const score = words.reduce((sum, item) => sum + (item.word ? item.word.length * item.word.length : 0), 0);

        if (score > bestScore) {
            bestScore = score;
            bestLetter = letter;
        }
    }

    const updatedBoard = [...aiBoard];
    updatedBoard[emptyIndex] = bestLetter;

    gameState.board.player2 = updatedBoard;
    gameState.wildLettersPlacedCount++;
    if (gameState.wildLettersPlacedCount >= 2) {
        gameState.status = 'completed';
    }
    updateGame();
};

const startTimer = (startTime, data) => {
    timerInterval = setInterval(async () => {
        const elapsedTime = Date.now() - startTime;
        const remainingSeconds = 60 - Math.floor(elapsedTime / 1000);

        if (remainingSeconds >= 0) {
            timerDisplayEl.textContent = `Time left: ${remainingSeconds}s`;
        } else {
            clearTimer();
            timerDisplayEl.textContent = 'Time\'s up!';

            const lettersToPlace = Array.isArray(data.turnLetters) ? data.turnLetters : [null, null];
            const bothSelected = lettersToPlace[0] !== null && lettersToPlace[1] !== null;
            const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

            if (!bothSelected) {
                 const turnLetters = [...lettersToPlace];
                 if (turnLetters[0] === null) {
                    const randomLetter = alphabet[Math.floor(Math.random() * alphabet.length)];
                    turnLetters[0] = randomLetter;
                 }
                 if (turnLetters[1] === null) {
                    const randomLetter = alphabet[Math.floor(Math.random() * alphabet.length)];
                    turnLetters[1] = randomLetter;
                 }

                 gameState.turnLetters = turnLetters;
                 updateGame();
                 showModal("Time's up! A random letter was chosen for any unselected letters.");

            } else {
                const playerBoard = [...data.board.player1];
                const emptyIndices = playerBoard
                    .map((val, idx) => (val === null ? idx : null))
                    .filter(val => val !== null);

                const lettersToPlace = data.turnLetters;

                // Place letters that haven't been placed yet
                const lettersToPlaceNow = lettersToPlace.filter(letter => !selectedLetters.some(s => s.letter === letter));

                if (data.currentTurn < 12) {
                    for (const letter of lettersToPlaceNow) {
                        if (emptyIndices.length > 0) {
                            const randomIndex = Math.floor(Math.random() * emptyIndices.length);
                            const cellIndex = emptyIndices.splice(randomIndex, 1)[0];
                            playerBoard[cellIndex] = letter;
                        }
                    }

                    gameState.board.player1 = playerBoard;
                    gameState.currentTurn++;
                    gameState.turnLetters = [null, null];
                    selectedLetters = [];
                    updateGame();
                    showModal("Time's up! Your letters were placed randomly.");
                } else if (data.currentTurn === 12) {
                     if (emptyIndices.length === 1) {
                         playerBoard[emptyIndices[0]] = lettersToPlace[0];
                         gameState.board.player1 = playerBoard;
                         gameState.wildLettersPlacedCount++;
                         if (gameState.wildLettersPlacedCount >= 2) {
                            gameState.status = 'completed';
                         }
                         updateGame();
                         showModal("Time's up! Your wild letter was placed randomly.");
                     }
                }
            }
        }
    }, 1000);
};

const clearTimer = () => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

const renderGrids = (boards, debugMode) => {
    yourGridEl.innerHTML = '';
    opponentGridEl.innerHTML = '';

    const yourBoard = boards.player1;
    const opponentBoard = boards.player2;

    yourBoard.forEach((letter, index) => {
        const cell = createCell(letter, index, true, debugMode);
        yourGridEl.appendChild(cell);
    });

    opponentBoard.forEach((letter, index) => {
        const cell = createCell(letter, index, false, debugMode);
        opponentGridEl.appendChild(cell);
    });
};

const createCell = (letter, index, isYourBoard, debugMode) => {
    const cell = document.createElement('div');
    cell.className = `grid-cell rounded-lg shadow-md transition-colors ${letter ? 'filled' : ''}`;

    // Show letters on both grids in debug mode
    if (isYourBoard || debugMode) {
        cell.innerHTML = `<span>${letter || ''}</span>`;
    } else {
        cell.innerHTML = `<span>${letter ? '?' : ''}</span>`;
    }

    if (isYourBoard && !letter) {
        cell.onclick = () => handleCellClick(index);
    }
    return cell;
};

const updateTurnStatus = (data) => {
    const turn = data.currentTurn;
    const status = data.status;

    if (status === 'completed') {
        turnStatusEl.textContent = 'Game Over!';
        return;
    } else if (turn === 12) {
        turnStatusEl.textContent = 'Final Turn! Place your Wild Letter';
    } else {
         turnStatusEl.textContent = `Turn: ${turn + 1} of 12`;
    }

    const isMyTurnToSelect = data.turnLetters[0] === null;
    const bothSelected = data.turnLetters[0] !== null && data.turnLetters[1] !== null;

    if (bothSelected) {
         if (turn === 12) {
             statusMessageEl.textContent = 'Both players have selected wild letters. Now place them!';
         } else {
             statusMessageEl.textContent = 'Both players have selected letters. Now place them!';
         }
    } else if (isMyTurnToSelect) {
         statusMessageEl.textContent = 'Your turn to select a letter.';
    } else {
        statusMessageEl.textContent = 'AI is choosing a letter...';
    }
};

const updateLetterSelectionUI = (data) => {
    letterSelectionContainer.innerHTML = '';
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const playerLetter = data.turnLetters[0];
    const opponentLetter = data.turnLetters[1];

    if (playerLetter) {
         letterSelectionContainer.innerHTML = `<span class="text-xl font-semibold">Your choice: ${playerLetter}</span>`;
         if (opponentLetter) {
             letterSelectionContainer.innerHTML += `<span class="text-xl font-semibold ml-4">Opponent's choice: ${opponentLetter}</span>`;
         } else {
            const opponentName = 'AI';
            letterSelectionContainer.innerHTML += `<span class="text-xl font-semibold ml-4">${opponentName}'s choice: ...</span>`;
         }
         return;
    }

    const myTurnToSelect = data.turnLetters[0] === null;
    if (data.status === 'in-progress' && myTurnToSelect) {
        alphabet.forEach(letter => {
            const button = document.createElement('button');
            button.textContent = letter;
            button.className = 'letter-button';
            button.onclick = () => selectLetter(letter);
            letterSelectionContainer.appendChild(button);
        });
    }
};

const updatePlacementStatus = (data) => {
    const bothSelected = Array.isArray(data.turnLetters) && data.turnLetters[0] !== null && data.turnLetters[1] !== null;
    if (bothSelected) {
         if (data.currentTurn === 12) {
              placementStatusEl.textContent = `Wild Letter to place: ${data.turnLetters[0]}`;
         } else {
              placementStatusEl.textContent = `Letters to place: ${data.turnLetters.join(', ')}`;
         }
    } else {
        placementStatusEl.textContent = '';
    }
};

const selectLetter = (letter) => {
    if (gameState.status !== 'in-progress') return;

    if (gameState.turnLetters[0] !== null) {
        showModal("You have already selected a letter for this turn.");
        return;
    }

    gameState.turnLetters[0] = letter;
    updateGame();
    setTimeout(aiSelectLetter, 500);
};

const handleCellClick = (index) => {
    const playerBoard = [...gameState.board.player1];

    if (playerBoard[index] !== null) {
        showModal("This cell is already filled.");
        return;
    }

    const lettersToPlace = gameState.turnLetters;
    const placedLettersCount = selectedLetters.length;

    if (gameState.currentTurn < 12) {
         if (placedLettersCount >= 2) {
            showModal("You have already placed all letters for this turn.");
            return;
         }
    } else {
         if (placedLettersCount >= 1) {
             showModal("You have already placed your wild letter.");
             return;
         }
    }

    const letterToPlace = lettersToPlace[placedLettersCount];
    if (!letterToPlace) {
        showModal("No letters to place yet.");
        return;
    }

    // Place the current letter on the board
    playerBoard[index] = letterToPlace;
    selectedLetters.push({ index, letter: letterToPlace });
    gameState.board.player1 = playerBoard;

    // If both letters have been placed, finalize the turn in this single update
    if (gameState.currentTurn < 12) {
        if (selectedLetters.length === 2) {
            selectedLetters = []; // Reset local state
            setTimeout(aiPlaceLetters, 1000);
        }
    } else {
         if (selectedLetters.length === 1) {
             const emptyIndices = playerBoard
                 .map((val, idx) => (val === null ? idx : null))
                 .filter(val => val !== null);

             if (emptyIndices.length === 0) {
                 gameState.wildLettersPlacedCount++;
                 if (gameState.wildLettersPlacedCount >= 2) {
                     gameState.status = 'completed';
                 }
                 selectedLetters = []; // Reset local state
                 setTimeout(aiPlaceWildLetter, 1000);
             } else {
                 // The user still has empty spots, don't end the game yet.
                 selectedLetters = [];
             }
         }
    }
    updateGame();
};

const getAndDisplayScores = (data) => {
    const yourBoard = data.board.player1;
    const opponentBoard = data.board.player2;

    const yourWords = getWordsFromBoard(yourBoard);
    const opponentWords = getWordsFromBoard(opponentBoard);

    let yourScore = 0;
    let opponentScore = 0;

    const displayScore = (words, scoreDetailsEl) => {
        scoreDetailsEl.innerHTML = '';
        words.forEach(item => {
            const length = item.word ? item.word.length : 0;
            const points = length > 0 ? length * length : 0; // Simple scoring
            scoreDetailsEl.innerHTML += `<p>${item.type}: ${item.word || 'No Word'} (Length: ${length}, Score: ${points})</p>`;
        });
        return words.reduce((sum, item) => sum + (item.word ? item.word.length * item.word.length : 0), 0);
    };

    finalScoreEl.innerHTML = `
        <h2 class="text-3xl font-bold mb-4">Final Scores</h2>
        <div class="flex justify-around text-center w-full">
            <div class="flex-1">
                <h3 class="text-xl font-semibold">Your Score</h3>
                <p id="your-final-score" class="text-4xl font-bold text-indigo-600">0</p>
                <div id="your-score-details" class="text-sm mt-2"></div>
            </div>
            <div class="flex-1">
                <h3 class="text-xl font-semibold">Opponent Score</h3>
                <p id="opponent-final-score" class="text-4xl font-bold text-indigo-600">0</p>
                <div id="opponent-score-details" class="text-sm mt-2"></div>
            </div>
        </div>
    `;

    const yourScoreDetailsEl = document.getElementById('your-score-details');
    const opponentScoreDetailsEl = document.getElementById('opponent-score-details');

    yourScore = displayScore(yourWords, yourScoreDetailsEl);
    opponentScore = displayScore(opponentWords, opponentScoreDetailsEl);

    document.getElementById('your-final-score').textContent = yourScore;
    document.getElementById('opponent-final-score').textContent = opponentScore;

    finalScoreEl.classList.remove('hidden');
};

// --- Debug Mode Toggle ---
debugModeBtn.onclick = () => {
    gameState.debugMode = !gameState.debugMode;
    showModal(`Debug mode is now ${gameState.debugMode ? 'ON' : 'OFF'}.`);
    updateGame();
};

window.onload = () => {
    lobbySection.classList.remove('hidden');
};