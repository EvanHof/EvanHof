# Twenty-Five Square Game

This is a two-player word game where you compete against another player or an AI to score the most points by forming words on a 5x5 grid.

## Table of Contents

- [Gameplay](#gameplay)
- [Setup](#setup)
- [File Structure](#file-structure)

## Gameplay

1. **Start a Game**: You can either create a new game and share the ID with a friend, or you can join an existing game using a game ID. You can also choose to play against an AI opponent.
2. **Letter Selection**: Each turn, both players secretly choose a letter from the alphabet.
3. **Letter Placement**: Once both players have chosen a letter, they are revealed. You must then place both your letter and your opponent's letter on your grid.
4. **Wildcard Round**: After 12 rounds, the grid will have one empty square left. In this final round, you can place any letter you choose in the last square.
5. **Scoring**: At the end of the game, points are awarded for words of 3, 4, or 5 letters found in the rows, columns, and two main diagonals of your grid. The player with the highest score wins.

## Setup

To run the game locally, you need to have a Firebase project set up.

1. **Firebase Configuration**:
   - Create a new project in the [Firebase Console](https://console.firebase.google.com/).
   - In your project, create a new Web App and copy the configuration details.
   - Paste your Firebase configuration into `firebase-config.js`, replacing the placeholder values.

2. **Run Locally**:
   - You can use any simple web server to run the game. If you have Python 3, you can run the following command in the project's root directory:
     ```bash
     python3 -m http.server
     ```
   - Open your browser and navigate to `http://localhost:8000` to play.

## File Structure

- `index.html`: The main HTML file that structures the game's UI.
- `style.css`: The stylesheet that provides the game's visual appearance.
- `script.js`: The core JavaScript file containing all the game logic.
- `dictionary.js`: A JavaScript file that contains an array of valid words for the game.
- `firebase-config.js`: The configuration file for connecting to your Firebase project.
