
const suits = ["cuori", "quadri", "fiori", "picche"];
const values = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

const symbols = {
    cuori: "♥",
    quadri: "♦",
    fiori: "♣",
    picche: "♠"
};

let balance = 1000;
let bet = 50;
let deck = [];
let cardsOut = 0;
let cardCounts = {};

let dealerHand = [];
let playerHands = [];
let activeHandIndex = 0;

let gameOver = true;
let insurancePending = false;
let insuranceBet = 0;
let hasSplit = false;
let dealerHoleCardHidden = true;

// ELEMENTI HTML
const $ = id => document.getElementById(id);

const balanceElement = $("balance");
const betDisplay = $("bet-display");
const betInput = $("bet-input");

const dealerCardsElement = $("dealer-cards");
const dealerScoreElement = $("dealer-score");
const playerHandsElement = $("player-hands");

const messageElement = $("game-message");
const insurancePanel = $("insurance-panel");

const hitButton = $("hit-button");
const standButton = $("stand-button");
const doubleButton = $("double-button");
const splitButton = $("split-button");
const newGameButton = $("new-game-button");

// SHOE
function createDeck() {
    const cards = [];

    for (let d = 0; d < 4; d++) {
        for (const suit of suits) {
            for (const value of values) {
                cards.push({ value, suit });
            }
        }
    }

    return cards;
}

function resetCardCounts() {
    cardCounts = {};

    for (const value of values) {
        for (const suit of suits) {
            cardCounts[`${value}_${suit}`] = 0;
        }
    }
}

function shuffleShoe() {
    deck = createDeck();

    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    cardsOut = 0;
    resetCardCounts();
}

function checkShuffle() {
    if (cardsOut >= 156 || deck.length === 0) {
        shuffleShoe();
    }
}

function drawCard() {
    if (deck.length === 0) {
        shuffleShoe();
    }

    const card = deck.pop();
    const key = `${card.value}_${card.suit}`;

    if (cardCounts[key] >= 4) {
        throw new Error("Conteggio delle carte non valido.");
    }

    cardCounts[key]++;
    cardsOut++;

    return card;
}

// PUNTEGGI
function cardValue(card) {
    if (card.value === "A") return 11;
    if (["K", "Q", "J"].includes(card.value)) return 10;
    return Number(card.value);
}

function calculateScore(hand) {
    let score = 0;
    let aces = 0;

    for (const card of hand) {
        score += cardValue(card);
        if (card.value === "A") aces++;
    }

    while (score > 21 && aces > 0) {
        score -= 10;
        aces--;
    }

    return score;
}

function isBlackjack(hand) {
    return hand.length === 2 && calculateScore(hand) === 21;
}

// GRAFICA CARTE
function createCardElement(card, hidden = false) {
    const element = document.createElement("div");

    if (hidden) {
        element.className = "card hidden-card";
        return element;
    }

    const symbol = symbols[card.suit];
    const red = card.suit === "cuori" || card.suit === "quadri";

    element.className = `card ${red ? "red" : "black"}`;

    const top = document.createElement("div");
    top.textContent = card.value + symbol;

    const center = document.createElement("div");
    center.className = "card-center";
    center.textContent = symbol;

    const bottom = document.createElement("div");
    bottom.className = "card-bottom";
    bottom.textContent = card.value + symbol;

    element.append(top, center, bottom);

    return element;
}

function renderDealer() {
    dealerCardsElement.innerHTML = "";

    dealerHand.forEach((card, index) => {
        dealerCardsElement.appendChild(
            createCardElement(card, index === 1 && dealerHoleCardHidden)
        );
    });

    if (dealerHoleCardHidden && dealerHand.length > 0) {
        dealerScoreElement.textContent =
            `Punteggio visibile: ${cardValue(dealerHand[0])}`;
    } else {
        dealerScoreElement.textContent =
            `Punteggio: ${calculateScore(dealerHand)}`;
    }
}

function renderPlayerHands() {
    playerHandsElement.innerHTML = "";

    playerHands.forEach((hand, index) => {
        const container = document.createElement("div");
        container.className = "player-hand";

        if (!gameOver && index === activeHandIndex) {
            container.classList.add("active-hand");
        }

        const title = document.createElement("h3");
        title.textContent = playerHands.length > 1
            ? `Mano ${index + 1}`
            : "La tua mano";

        const cards = document.createElement("div");
        cards.className = "hand-cards";

        hand.cards.forEach(card => {
            cards.appendChild(createCardElement(card));
        });

        const score = document.createElement("p");
        score.className = "hand-score";
        score.textContent = `Punteggio: ${calculateScore(hand.cards)}`;

        container.append(title, cards, score);
        playerHandsElement.appendChild(container);
    });
}

function updateInfo() {
    balanceElement.textContent = balance;
    betDisplay.textContent = bet;
    betInput.value = bet;
}

function renderGame() {
    renderDealer();
    renderPlayerHands();
    updateInfo();
    updateButtons();
}

// PULSANTI
function updateButtons() {
    const hand = playerHands[activeHandIndex];

    const canPlay = Boolean(
        !gameOver &&
        !insurancePending &&
        hand &&
        !hand.finished &&
        calculateScore(hand.cards) < 21
    );

    hitButton.disabled = !canPlay;
    standButton.disabled = !canPlay;

    doubleButton.disabled = !(
        canPlay &&
        hand.cards.length === 2 &&
        balance >= hand.bet
    );

    splitButton.disabled = !(
        canPlay &&
        !hasSplit &&
        hand.cards.length === 2 &&
        hand.cards[0].value === hand.cards[1].value &&
        balance >= hand.bet
    );

    newGameButton.disabled = !gameOver;
}

// NUOVA PARTITA
function newGame() {
    if (!gameOver) return;

    const selectedBet = Math.floor(Number(betInput.value));

    if (!Number.isFinite(selectedBet) || selectedBet < 10) {
        messageElement.textContent = "Puntata minima: 10 crediti.";
        return;
    }

    if (selectedBet > balance) {
        messageElement.textContent = "Crediti insufficienti.";
        return;
    }

    bet = selectedBet;
    checkShuffle();

    balance -= bet;

    dealerHand = [];
    playerHands = [{
        cards: [],
        bet: bet,
        finished: false
    }];

    activeHandIndex = 0;
    insurancePending = false;
    insuranceBet = 0;
    hasSplit = false;
    dealerHoleCardHidden = true;
    gameOver = false;

    playerHands[0].cards.push(drawCard());
    dealerHand.push(drawCard());
    playerHands[0].cards.push(drawCard());
    dealerHand.push(drawCard());

    insurancePanel.classList.add("hidden");

    messageElement.textContent = "Partita iniziata!";
    renderGame();

    if (dealerHand[0].value === "A") {
        insurancePending = true;
        insurancePanel.classList.remove("hidden");
        updateButtons();
        return;
    }

    resolveBlackjack();
}

function resolveBlackjack() {
    const playerBJ = isBlackjack(playerHands[0].cards);
    const dealerBJ = isBlackjack(dealerHand);

    if (dealerBJ) {
        dealerHoleCardHidden = false;

        if (playerBJ) {
            balance += bet;
            finishRound("Blackjack per entrambi: pareggio!");
        } else {
            finishRound("Il mazziere ha Blackjack. Hai perso.");
        }

        return;
    }

    if (playerBJ) {
        balance += bet * 2.5;
        finishRound("BLACKJACK! Pagamento 3:2!");
        return;
    }

    renderGame();
}

// ASSICURAZIONE
function takeInsurance() {
    const cost = bet / 2;

    if (!insurancePending || balance < cost) return;

    balance -= cost;
    insuranceBet = cost;

    insurancePending = false;
    insurancePanel.classList.add("hidden");

    resolveInsurance();
}

function declineInsurance() {
    if (!insurancePending) return;

    insurancePending = false;
    insurancePanel.classList.add("hidden");

    resolveInsurance();
}

function resolveInsurance() {
    const dealerBJ = isBlackjack(dealerHand);

    if (dealerBJ) {
        dealerHoleCardHidden = false;

        if (insuranceBet > 0) {
            balance += insuranceBet * 3;
        }

        if (isBlackjack(playerHands[0].cards)) {
            balance += bet;
            finishRound("Blackjack per entrambi: pareggio!");
        } else {
            finishRound("Il mazziere ha Blackjack.");
        }

        return;
    }

    if (isBlackjack(playerHands[0].cards)) {
        balance += bet * 2.5;
        finishRound("BLACKJACK! Pagamento 3:2!");
        return;
    }

    messageElement.textContent = "Tocca a te!";
    renderGame();
}

// CARTA
function hit() {
    if (gameOver || insurancePending) return;

    const hand = playerHands[activeHandIndex];
    if (!hand || hand.finished) return;

    hand.cards.push(drawCard());

    const score = calculateScore(hand.cards);

    if (score >= 21) {
        hand.finished = true;
        advanceHand();
    } else {
        renderGame();
    }
}

// STAI
function stand() {
    if (gameOver || insurancePending) return;

    const hand = playerHands[activeHandIndex];
    if (!hand) return;

    hand.finished = true;
    advanceHand();
}

// RADDOPPIA
function doubleDown() {
    if (gameOver || insurancePending) return;

    const hand = playerHands[activeHandIndex];

    if (!hand || hand.finished || hand.cards.length !== 2) return;
    if (balance < hand.bet) return;

    balance -= hand.bet;
    hand.bet *= 2;

    hand.cards.push(drawCard());
    hand.finished = true;

    advanceHand();
}

// SPLIT
function splitHand() {
    if (gameOver || insurancePending || hasSplit) return;

    const hand = playerHands[activeHandIndex];

    if (!hand || hand.cards.length !== 2) return;

    if (hand.cards[0].value !== hand.cards[1].value) return;
    if (balance < hand.bet) return;

    balance -= hand.bet;

    const first = hand.cards[0];
    const second = hand.cards[1];

    const splitAces = first.value === "A";

    const hand1 = {
        cards: [first, drawCard()],
        bet: hand.bet,
        finished: splitAces
    };

    const hand2 = {
        cards: [second, drawCard()],
        bet: hand.bet,
        finished: splitAces
    };

    playerHands.splice(activeHandIndex, 1, hand1, hand2);
    hasSplit = true;

    if (splitAces) {
        advanceHand();
    } else {
        messageElement.textContent = "Split effettuato!";
        renderGame();
    }
}

// CAMBIO MANO
function advanceHand() {
    renderGame();

    let next = activeHandIndex + 1;

    while (next < playerHands.length && playerHands[next].finished) {
        next++;
    }

    if (next < playerHands.length) {
        activeHandIndex = next;
        messageElement.textContent = `Tocca alla mano ${next + 1}.`;
        renderGame();
    } else {
        dealerTurn();
    }
}

// TURNO MAZZIERE
function dealerTurn() {
    dealerHoleCardHidden = false;

    const someoneAlive = playerHands.some(
        hand => calculateScore(hand.cards) <= 21
    );

    if (someoneAlive) {
        while (calculateScore(dealerHand) < 17) {
            dealerHand.push(drawCard());
        }
    }

    renderDealer();
    settleHands();
}

// PAGAMENTI
function settleHands() {
    const dealerScore = calculateScore(dealerHand);
    const dealerBust = dealerScore > 21;

    let wins = 0;
    let losses = 0;
    let pushes = 0;

    playerHands.forEach(hand => {
        const score = calculateScore(hand.cards);

        if (score > 21) {
            losses++;
        } else if (dealerBust || score > dealerScore) {
            balance += hand.bet * 2;
            wins++;
        } else if (score === dealerScore) {
            balance += hand.bet;
            pushes++;
        } else {
            losses++;
        }
    });

    finishRound(
        `Risultato: ${wins} vinte, ${losses} perse, ${pushes} pareggiate.`
    );
}

// FINE PARTITA
function finishRound(message) {
    gameOver = true;
    insurancePending = false;

    insurancePanel.classList.add("hidden");
    messageElement.textContent = message;

    renderGame();
}

// EVENTI
hitButton.addEventListener("click", hit);
standButton.addEventListener("click", stand);
doubleButton.addEventListener("click", doubleDown);
splitButton.addEventListener("click", splitHand);
newGameButton.addEventListener("click", newGame);

$("insurance-yes").addEventListener("click", takeInsurance);
$("insurance-no").addEventListener("click", declineInsurance);

$("increase-bet").addEventListener("click", () => {
    bet = Math.min(balance, bet + 10);
    updateInfo();
});

$("decrease-bet").addEventListener("click", () => {
    bet = Math.max(10, bet - 10);
    updateInfo();
});

betInput.addEventListener("change", () => {
    const value = Math.floor(Number(betInput.value));

    bet = Number.isFinite(value)
        ? Math.max(10, Math.min(value, balance))
        : 10;

    updateInfo();
});

// AVVIO
shuffleShoe();
renderGame();
