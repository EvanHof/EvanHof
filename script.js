import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, addDoc, where, getDocs, setLogLevel } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { firebaseConfig, appId } from './firebase-config.js';

// Initialize Firebase??
//const app = initializeApp(firebaseConfig);
//const analytics = getAnalytics(app);

const initialAuthToken = null; // We are not using a custom token, so we can set this to null

// --- Global Variables ---
let db;
let auth;
let userId;
let gameId;
let isPlayer1;
let selectedLetters = [];
let gameDocRef;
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
/**
 * Displays a modal with a given message.
 * @param {string} message - The message to display in the modal.
 */
const showModal = (message) => {
    modalMessageEl.textContent = message;
    modal.style.display = 'block';
};

/**
 * Hides the modal.
 */
const hideModal = () => {
    modal.style.display = 'none';
}

modalCloseBtn.onclick = hideModal;

/**
 * Hides the modal when the user clicks outside of it.
 * @param {Event} event - The click event.
 */
const handleWindowClick = (event) => {
    if (event.target == modal) {
        hideModal();
    }
};
window.onclick = handleWindowClick;

// --- Firebase Initialization and Authentication ---
/**
 * Initializes the Firebase app, Firestore, and Authentication.
 * It also handles anonymous user sign-in.
 */
const initializeFirebase = async () => {
    try {
        // setLogLevel('debug'); // Uncomment to see Firebase logs
        const firebaseApp = initializeApp(firebaseConfig);
        db = getFirestore(firebaseApp);
        auth = getAuth(firebaseApp);

        if (initialAuthToken) {
            await signInWithCustomToken(auth, initialAuthToken);
        } else {
            await signInAnonymously(auth);
        }

        onAuthStateChanged(auth, (user) => {
            if (user) {
                userId = user.uid;
                console.log("Authenticated as:", userId);
                lobbySection.classList.remove('hidden');
            } else {
                console.log("Authentication failed. Signing in anonymously.");
                signInAnonymously(auth);
            }
        });

    } catch (error) {
        console.error("Error initializing Firebase:", error);
        showModal("Failed to connect to the server. Please try refreshing.");
    }
};

// --- Game Lobby Functions ---
/**
 * Creates a new game when the "Create New Game" button is clicked.
 * It sets up a new game document in Firestore and transitions the UI to the game view.
 */
const createNewGame = async () => {
    try {
        const gamesCollection = collection(db, `artifacts/${appId}/public/data/games`);
        const newGameDoc = await addDoc(gamesCollection, {
            players: [userId],
            status: 'waiting',
            gameMode: 'human',
            board: {
                player1: Array(25).fill(null),
                player2: Array(25).fill(null),
            },
            currentTurn: 0,
            turnLetters: [null, null],
            timerStartAt: null,
            player1Id: userId,
            player2Id: null,
            wildLettersPlacedCount: 0,
            debugMode: false,
            createdAt: Date.now()
        });
        gameId = newGameDoc.id;
        isPlayer1 = true;
        gameIdDisplay.textContent = `Game ID: ${gameId}`;
        showModal(`Game created! Share this ID with a friend: ${gameId}`);
        console.log("Game created with ID:", gameId);
        lobbySection.classList.add('hidden');
        gameSection.classList.remove('hidden');
        setupGameListener();
    } catch (e) {
        console.error("Error creating game:", e);
        showModal("Error creating game. Please try again.");
    }
}
document.getElementById('create-game-btn').onclick = createNewGame;

/**
 * Creates a new game against an AI opponent when the "Play Against AI" button is clicked.
 * It sets up a new game document in Firestore with an AI player and transitions the UI to the game view.
 */
const createAiGame = async () => {
    try {
        const gamesCollection = collection(db, `artifacts/${appId}/public/data/games`);
        const newGameDoc = await addDoc(gamesCollection, {
            players: [userId, AI_PLAYER_ID],
            status: 'in-progress',
            gameMode: 'AI',
            board: {
                player1: Array(25).fill(null),
                player2: Array(25).fill(null),
            },
            currentTurn: 0,
            turnLetters: [null, null],
            timerStartAt: null, // Set to null to start with player 1's turn
            player1Id: userId,
            player2Id: AI_PLAYER_ID,
            wildLettersPlacedCount: 0,
            debugMode: false,
            createdAt: Date.now()
        });
        gameId = newGameDoc.id;
        isPlayer1 = true;
        gameIdDisplay.textContent = `Game Mode: AI vs Human`;
        showModal(`Starting a game against the AI!`);
        console.log("AI Game created with ID:", gameId);
        lobbySection.classList.add('hidden');
        gameSection.classList.remove('hidden');
        setupGameListener();
    } catch (e) {
        console.error("Error creating AI game:", e);
        showModal("Error creating AI game. Please try again.");
    }
};
document.getElementById('create-ai-game-btn').onclick = createAiGame;

/**
 * Joins an existing game when the "Join Game" button is clicked.
 * It validates the game ID, updates the game document in Firestore, and transitions the UI to the game view.
 */
const joinGame = async () => {
    const inputId = document.getElementById('game-id-input').value.trim();
    if (inputId) {
        try {
            gameDocRef = doc(db, `artifacts/${appId}/public/data/games/${inputId}`);
            const gameDoc = await getDoc(gameDocRef);
            if (gameDoc.exists()) {
                const gameData = gameDoc.data();
                if (gameData.gameMode === 'human' && gameData.players.length === 1 && gameData.status === 'waiting') {
                    await updateDoc(gameDocRef, {
                        players: [...gameData.players, userId],
                        player2Id: userId,
                        status: 'in-progress',
                        timerStartAt: Date.now()
                    });
                    gameId = inputId;
                    isPlayer1 = false;
                    gameIdDisplay.textContent = `Game ID: ${gameId}`;
                    lobbySection.classList.add('hidden');
                    gameSection.classList.remove('hidden');
                    setupGameListener();
                } else {
                    showModal("This game is full or already in progress.");
                }
            } else {
                showModal("Game not found. Please check the ID.");
            }
        } catch (e) {
            console.error("Error joining game:", e);
            showModal("Error joining game. Please try again.");
        }
    } else {
        showModal("Please enter a game ID.");
    }
};
document.getElementById('join-game-btn').onclick = joinGame;

// --- Word Scoring Helper Functions ---
/**
 * Checks for 3, 4, or 5-letter words in a given sequence of letters.
 * @param {string[]} sequence - An array of letters.
 * @returns {string|null} The longest word found, or null if no word is found.
 */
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

/**
 * Extracts all possible words from a 5x5 game board.
 * It checks rows, columns, and both diagonals.
 * @param {string[]} board - A 25-element array representing the game board.
 * @returns {Object[]} An array of objects, each containing the type of sequence (e.g., "Row 1") and the word found.
 */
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
/**
 * AI selects a letter based on English letter frequencies.
 * @param {Object} data - The current game data from Firestore.
 */
const aiSelectLetter = async (data) => {
    // A string of letters weighted by their frequency in English
    const letterFrequencies = "EEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ";
    const randomLetter = letterFrequencies[Math.floor(Math.random() * letterFrequencies.length)];

    const turnLetters = Array.isArray(data.turnLetters) ? [...data.turnLetters] : [null, null];
    turnLetters[1] = randomLetter;

    await updateDoc(gameDocRef, {
        turnLetters: turnLetters,
        timerStartAt: Date.now()
    });
};

/**
 * AI places its two letters on the board. It tries to find the placement that maximizes its score.
 * @param {Object} gameData - The current game data from Firestore.
 */
const aiPlaceLetters = async (gameData) => {
    const aiBoard = gameData.board.player2;
    const lettersToPlace = isPlayer1 ? [gameData.turnLetters[1], gameData.turnLetters[0]] : gameData.turnLetters;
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

    await updateDoc(gameDocRef, {
        board: { ...gameData.board, player2: updatedBoard },
        currentTurn: gameData.currentTurn + 1,
        turnLetters: [null, null],
        timerStartAt: Date.now()
    });
};

/**
 * AI places its wild letter in the last remaining empty cell. It chooses the letter that maximizes its score.
 * @param {Object} gameData - The current game data from Firestore.
 */
const aiPlaceWildLetter = async (gameData) => {
    const aiBoard = gameData.board.player2;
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

    const wildLettersPlacedCount = gameData.wildLettersPlacedCount + 1;
    await updateDoc(gameDocRef, {
        board: { ...gameData.board, player2: updatedBoard },
        wildLettersPlacedCount: wildLettersPlacedCount,
        status: wildLettersPlacedCount >= 2 ? 'completed' : gameData.status
    });
};

// --- Game Logic and UI Functions ---
/**
 * Sets up a real-time listener on the game document in Firestore.
 * This function is the core of the game's reactivity, updating the UI whenever the game state changes.
 */
const setupGameListener = () => {
    if (!gameId) {
        console.error("No game ID available for listener.");
        return;
    }
    gameDocRef = doc(db, `artifacts/${appId}/public/data/games/${gameId}`);

    onSnapshot(gameDocRef, async (docSnap) => {
        if (!docSnap.exists()) {
            showModal("Game not found or has ended.");
            location.reload();
            return;
        }

        const data = docSnap.data();

        if (data.status === 'completed') {
            statusMessageEl.textContent = "Game over! Ready for scoring.";
            renderGrids(data.board, true); // Render both grids
            getAndDisplayScores(data);
            return;
        }

        const lettersToPlace = Array.isArray(data.turnLetters) ? data.turnLetters : [null, null];
        renderGrids(data.board, data.debugMode);
        updateTurnStatus(data);
        updateLetterSelectionUI(data);

        const player1Letter = lettersToPlace[0];
        const player2Letter = lettersToPlace[1];

        // Update the visual display of selected letters
        yourLettersDisplay.textContent = isPlayer1 ? (player1Letter || '') : (player2Letter || '');
        opponentLettersDisplay.textContent = isPlayer1 ? (player2Letter || '') : (player1Letter || '');

        const bothSelected = player1Letter !== null && player2Letter !== null;

        // Start or update timer
        clearTimer();
        if (data.status === 'in-progress' && data.timerStartAt) {
            startTimer(data.timerStartAt, data);
        }

        // AI Logic - Check if it's AI's turn to act
        if (data.gameMode === 'AI' && data.status === 'in-progress') {
            // AI selects letter
            if (isPlayer1 && data.turnLetters[0] !== null && data.turnLetters[1] === null) {
                aiSelectLetter(data);
            }

            // AI places letters
            if (bothSelected && data.turnLetters.every(letter => letter !== null)) {
                const humanPlacedLettersCount = data.board.player1.filter(l => l !== null).length;
                const aiPlacedLettersCount = data.board.player2.filter(l => l !== null).length;
                const lettersToPlaceThisTurn = data.currentTurn * 2;

                if (data.currentTurn < 12) {
                    if (humanPlacedLettersCount === lettersToPlaceThisTurn + 2 && aiPlacedLettersCount === lettersToPlaceThisTurn) {
                        if (isPlayer1) {
                            setTimeout(() => {
                                aiPlaceLetters(data);
                            }, 1000);
                        }
                    }
                } else if (data.currentTurn === 12) {
                    if (humanPlacedLettersCount === 25 && aiPlacedLettersCount === 24) {
                        if (isPlayer1) {
                            setTimeout(() => {
                                aiPlaceWildLetter(data);
                            }, 1000);
                        }
                    }
                }
            }
        }

         // Handle letter placement status and logic
        if (data.currentTurn < 12 && bothSelected && Array.isArray(lettersToPlace) && lettersToPlace.every(letter => letter !== null)) {
            placementStatusEl.textContent = `Letters to place: ${lettersToPlace.join(', ')}`;
        } else if (data.currentTurn === 12 && bothSelected) {
            placementStatusEl.textContent = `Wild Letter to place: ${lettersToPlace.join(', ')}`;
        }
         else {
            placementStatusEl.textContent = '';
        }
    });
};

/**
 * Starts a 60-second timer. If the timer runs out, it automatically selects a random letter
 * or places the selected letters randomly on the board.
 * @param {number} startTime - The timestamp when the timer should start.
 * @param {Object} data - The current game data from Firestore.
 */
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

                 const newStartTime = Date.now();
                 await updateDoc(gameDocRef, { turnLetters: turnLetters, timerStartAt: newStartTime });
                 showModal("Time's up! A random letter was chosen for any unselected letters.");

            } else {
                const playerBoardKey = isPlayer1 ? 'player1' : 'player2';
                const playerBoard = [...data.board[playerBoardKey]];
                const emptyIndices = playerBoard
                    .map((val, idx) => (val === null ? idx : null))
                    .filter(val => val !== null);

                const lettersToPlace = isPlayer1 ? data.turnLetters : [data.turnLetters[1], data.turnLetters[0]];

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

                    const updatedBoard = isPlayer1 ? { player1: playerBoard } : { player2: playerBoard };

                    await updateDoc(gameDocRef, {
                        board: { ...data.board, ...updatedBoard },
                        currentTurn: data.currentTurn + 1,
                        turnLetters: [null, null],
                        timerStartAt: Date.now()
                    });
                    selectedLetters = [];
                    showModal("Time's up! Your letters were placed randomly.");
                } else if (data.currentTurn === 12) {
                     if (emptyIndices.length === 1) {
                         playerBoard[emptyIndices[0]] = lettersToPlace[0];
                         const updatedBoard = isPlayer1 ? { player1: playerBoard } : { player2: playerBoard };
                         await updateDoc(gameDocRef, {
                             board: { ...data.board, ...updatedBoard },
                             wildLettersPlacedCount: data.wildLettersPlacedCount + 1,
                             status: data.wildLettersPlacedCount + 1 >= 2 ? 'completed' : data.status
                         });
                         showModal("Time's up! Your wild letter was placed randomly.");
                     }
                }
            }
        }
    }, 1000);
};

/**
 * Clears the timer interval.
 */
const clearTimer = () => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

/**
 * Renders both the player's and the opponent's grids.
 * @param {Object} boards - An object containing the player1 and player2 boards.
 * @param {boolean} debugMode - A boolean indicating whether debug mode is enabled.
 */
const renderGrids = (boards, debugMode) => {
    yourGridEl.innerHTML = '';
    opponentGridEl.innerHTML = '';

    const yourBoard = isPlayer1 ? boards.player1 : boards.player2;
    const opponentBoard = isPlayer1 ? boards.player2 : boards.player1;

    yourBoard.forEach((letter, index) => {
        const cell = createCell(letter, index, true, debugMode);
        yourGridEl.appendChild(cell);
    });

    opponentBoard.forEach((letter, index) => {
        const cell = createCell(letter, index, false, debugMode);
        opponentGridEl.appendChild(cell);
    });
};

/**
 * Creates a single grid cell element.
 * @param {string|null} letter - The letter to display in the cell, or null if the cell is empty.
 * @param {number} index - The index of the cell in the grid.
 * @param {boolean} isYourBoard - A boolean indicating whether the cell belongs to the player's board.
 * @param {boolean} debugMode - A boolean indicating whether debug mode is enabled.
 * @returns {HTMLElement} The created grid cell element.
 */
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

/**
 * Updates the turn status display.
 * @param {Object} data - The current game data from Firestore.
 */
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

    if (status === 'waiting') {
         statusMessageEl.textContent = 'Waiting for another player...';
         return;
    }

    const isMyTurnToSelect = (isPlayer1 && data.turnLetters[0] === null) || (!isPlayer1 && data.turnLetters[1] === null);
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
         if (data.gameMode === 'AI') {
            statusMessageEl.textContent = 'AI is choosing a letter...';
         } else {
            statusMessageEl.textContent = 'Waiting for opponent to select a letter.';
         }
    }
};

/**
 * Updates the letter selection UI, displaying either the alphabet buttons or the selected letters.
 * @param {Object} data - The current game data from Firestore.
 */
const updateLetterSelectionUI = (data) => {
    letterSelectionContainer.innerHTML = '';
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const playerLetter = isPlayer1 ? data.turnLetters[0] : data.turnLetters[1];
    const opponentLetter = isPlayer1 ? data.turnLetters[1] : data.turnLetters[0];

    if (playerLetter) {
         letterSelectionContainer.innerHTML = `<span class="text-xl font-semibold">Your choice: ${playerLetter}</span>`;
         if (opponentLetter) {
             letterSelectionContainer.innerHTML += `<span class="text-xl font-semibold ml-4">Opponent's choice: ${opponentLetter}</span>`;
         } else {
            const opponentName = data.gameMode === 'AI' ? 'AI' : 'Opponent';
            letterSelectionContainer.innerHTML += `<span class="text-xl font-semibold ml-4">${opponentName}'s choice: ...</span>`;
         }
         return;
    }

    const myTurnToSelect = (isPlayer1 && data.turnLetters[0] === null) || (!isPlayer1 && data.turnLetters[1] === null);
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

/**
 * Updates the placement status message, indicating which letters need to be placed.
 * @param {Object} data - The current game data from Firestore.
 */
const updatePlacementStatus = (data) => {
    const bothSelected = Array.isArray(data.turnLetters) && data.turnLetters[0] !== null && data.turnLetters[1] !== null;
    if (bothSelected) {
         if (data.currentTurn === 12) {
              placementStatusEl.textContent = `Wild Letter to place: ${isPlayer1 ? data.turnLetters[0] : data.turnLetters[1]}`;
         } else {
              placementStatusEl.textContent = `Letters to place: ${data.turnLetters.join(', ')}`;
         }
    } else {
        placementStatusEl.textContent = '';
    }
};

/**
 * Handles the player's letter selection.
 * @param {string} letter - The letter selected by the player.
 */
const selectLetter = async (letter) => {
    if (!gameId || !userId) return;

    try {
        const gameDoc = await getDoc(gameDocRef);
        const data = gameDoc.data();
        if (data.status !== 'in-progress') return;

        const turnLetters = Array.isArray(data.turnLetters) ? [...data.turnLetters] : [null, null];
        const myTurnIndex = isPlayer1 ? 0 : 1;

        if (turnLetters[myTurnIndex] !== null) {
            showModal("You have already selected a letter for this turn.");
            return;
        }

        turnLetters[myTurnIndex] = letter;

        await updateDoc(gameDocRef, {
            turnLetters: turnLetters,
            timerStartAt: Date.now()
        });
    } catch (e) {
        console.error("Error selecting letter:", e);
        showModal("Error selecting letter. Please try again.");
    }
};

/**
 * Handles a click on a grid cell, placing the appropriate letter on the board.
 * @param {number} index - The index of the clicked cell.
 */
const handleCellClick = async (index) => {
    if (!gameId || !userId) return;
    const gameDoc = await getDoc(gameDocRef);
    const data = gameDoc.data();
    const playerBoardKey = isPlayer1 ? 'player1' : 'player2';
    const playerBoard = [...data.board[playerBoardKey]];

    if (playerBoard[index] !== null) {
        showModal("This cell is already filled.");
        return;
    }

    const lettersToPlace = isPlayer1 ? data.turnLetters : [data.turnLetters[1], data.turnLetters[0]];

    const placedLettersCount = selectedLetters.length;

    if (data.currentTurn < 12) {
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

    // Create a single update object for Firestore
    const updatedData = {
        board: { ...data.board, [playerBoardKey]: playerBoard }
    };

    // If both letters have been placed, finalize the turn in this single update
    if (data.currentTurn < 12) {
        if (selectedLetters.length === 2) {
            Object.assign(updatedData, {
                currentTurn: data.currentTurn + 1,
                turnLetters: [null, null],
                timerStartAt: Date.now()
            });
            selectedLetters = []; // Reset local state
        }
    } else {
         if (selectedLetters.length === 1) {
             const emptyIndices = playerBoard
                 .map((val, idx) => (val === null ? idx : null))
                 .filter(val => val !== null);

             if (emptyIndices.length === 0) {
                 const wildLettersPlacedCount = data.wildLettersPlacedCount + 1;
                 Object.assign(updatedData, {
                     wildLettersPlacedCount: wildLettersPlacedCount,
                     status: wildLettersPlacedCount >= 2 ? 'completed' : data.status
                 });
                 selectedLetters = []; // Reset local state
             } else {
                 // The user still has empty spots, don't end the game yet.
                 selectedLetters = [];
             }
         }
    }

    await updateDoc(gameDocRef, updatedData);
};

/**
 * Calculates and displays the final scores for both players.
 * @param {Object} data - The final game data from Firestore.
 */
const getAndDisplayScores = (data) => {
    const yourBoard = isPlayer1 ? data.board.player1 : data.board.player2;
    const opponentBoard = isPlayer1 ? data.board.player2 : data.board.player1;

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
/**
 * Toggles debug mode on and off.
 */
const toggleDebugMode = async () => {
    if (!gameId) return;
    try {
        const gameDoc = await getDoc(gameDocRef);
        const data = gameDoc.data();
        const newDebugMode = !data.debugMode;
        await updateDoc(gameDocRef, { debugMode: newDebugMode });
        showModal(`Debug mode is now ${newDebugMode ? 'ON' : 'OFF'}.`);
    } catch (e) {
        console.error("Error toggling debug mode:", e);
        showModal("Error toggling debug mode. Please try again.");
    }
}
debugModeBtn.onclick = toggleDebugMode;

/**
 * Initializes the Firebase app when the window loads.
 */
window.onload = initializeFirebase;