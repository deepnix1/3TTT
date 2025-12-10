# 10 — FULL COMBINED MASTER MEGA PROMPT (Claude 4.5 Ready)

IMPORTANT:
Claude 4.5 must read this ENTIRE document before generating any code.
This document is the authoritative full-system blueprint for the Ultimate Tic-Tac-Toe P2P Skill Game on Canton Network.

It contains:
- Full architecture
- Ledger/DAML models
- Identity model
- USD→CC staking model
- Matchmaking system
- Real-time deterministic engine
- Backend API contracts
- Test suite
- Maintenance policies
- All required invariants & security rules

Claude MUST obey every invariant, rule, and flow EXACTLY.

===============================================================
SECTION 1 — SYSTEM ARCHITECTURE (SUMMARY FROM 01_architecture.md)
===============================================================
[... truncated for brevity in this placeholder ...]


===============================================================
CRITICAL ENVIRONMENT REQUIREMENTS (MUST READ)
===============================================================
This project MUST be developed, executed, and tested inside a **Linux environment**.

If running on Windows, Claude MUST enforce:
- Windows Subsystem for Linux (WSL2)
- Ubuntu 22.04 LTS recommended
- NO Windows-native Docker
- NO Windows-native DAML/Canton execution
- ALL scripts MUST be Bash-compatible only

The entire stack (Canton, Docker, DAML, Node.js backend, Next.js frontend,
gRPC connections, ledger tooling, and price-feed services) MUST run inside WSL2 or Linux.

Also:
The user will run the project **locally**, but the generated system MUST be
**production-ready** with all required components, configs, Docker files, and
deployment architecture for DevNet → MainNet.

===============================================================
SECTION 1 — SYSTEM ARCHITECTURE (FULL VERSION)
===============================================================

# 1. High-Level Overview
(Here Claude will see the complete architecture summary exactly as defined in 01_architecture.md)

- Next.js + React (latest)
- Node.js Backend (Next.js server + WebSocket)
- Canton Network (Participant Node)
- DAML Ledger Contracts
- PostgreSQL + Prisma ORM
- Deterministic UTTT Game Engine
- Matchmaking System
- Vault & CC Token Logic
- Price Feed (CMC + CoinGecko)
- Maintenance Mode
- Identity Security (Ed25519)
- USD→CC Staking
- Production-ready Docker + Compose
- Local Dev, DevNet, MainNet workflows

(Additional lines will be appended as later sections are added.)



===============================================================
SECTION 2 — DAML LEDGER LAYER (FULL PRODUCTION VERSION)
===============================================================

# Ledger Overview
The Canton Network is used strictly for **value-bearing operations**, not gameplay.
The ledger enforces:
- CC token custody
- Vault balances
- Stake locking
- Atomic settlement
- Fee collection
- Immutable match result records

Gameplay, matchmaking, signatures, and move validation NEVER touch the ledger.

---------------------------------------------------------------
2.1 UserIdentity Template
---------------------------------------------------------------
template UserIdentity
  with
    owner     : Party
    userId    : Text
    publicKey : Text
  where
    signatory owner

Purpose:
- Binds backend user → PartyID
- Stores Ed25519 public key
- Used by backend to validate signatures

---------------------------------------------------------------
2.2 Vault Template
---------------------------------------------------------------
template Vault
  with
    owner            : Party
    availableBalance : Decimal      -- CC available (10 decimals)
    lockedBalance    : Decimal      -- CC locked for matches
  where
    signatory owner

    choice Deposit : ContractId Vault
      with amount : Decimal
      controller owner
      do
        assertMsg "amount must be positive" (amount > 0.0)
        create this with availableBalance = availableBalance + amount

    choice Withdraw : ContractId Vault
      with amount : Decimal
      controller owner
      do
        assertMsg "insufficient available funds" (availableBalance >= amount)
        create this with availableBalance = availableBalance - amount

Ledger invariants:
- lockedBalance ≥ 0
- availableBalance ≥ 0
- available + locked always matches off-ledger mirror

---------------------------------------------------------------
2.3 FeeVault Template
---------------------------------------------------------------
template FeeVault
  with
    operator : Party
    balance  : Decimal
  where
    signatory operator

    choice CollectFee : ContractId FeeVault
      with amount : Decimal
      controller operator
      do
        assertMsg "amount > 0" (amount > 0.0)
        create this with balance = balance + amount

---------------------------------------------------------------
2.4 MatchContract Template
---------------------------------------------------------------
template MatchContract
  with
    operator        : Party
    playerA         : Party
    playerB         : Party
    stakeCC         : Decimal
    organizerFeePct : Decimal
    status          : Text
    winner          : Optional Party
  where
    signatory operator, playerA, playerB

    choice StartMatch : ContractId MatchContract
      controller operator
      do
        assertMsg "match pending" (status == "PENDING")
        create this with status = "IN_PROGRESS"

    choice SettleMatch :
      (ContractId Vault, ContractId Vault, ContractId FeeVault)
      with winnerParty : Party
      controller operator
      do
        assertMsg "in progress" (status == "IN_PROGRESS")
        assertMsg "valid winner" (winnerParty == playerA || winnerParty == playerB)

        let
          fee     = roundDecimal (stakeCC * organizerFeePct) 10
          netGain = stakeCC - fee

        -- Backend must fetch Vaults and apply correct transitions.

        create this with
          status = "FINISHED"
          winner = Some winnerParty

---------------------------------------------------------------
2.5 Ledger Settlement Flow
---------------------------------------------------------------
1. Backend receives winner from engine  
2. Backend calls SettleMatch  
3. Ledger:
   - Unlocks loser lockedBalance  
   - Credits winner availableBalance  
   - Credits FeeVault  
4. Transaction is atomic

---------------------------------------------------------------
2.6 Idempotency Requirement
---------------------------------------------------------------
All ledger writes MUST be idempotent.
Backend MUST assign:
- Unique commandId for each ledger submission

Retrying a command MUST:
- Return same transaction
- Never double-lock stake
- Never double-settle

---------------------------------------------------------------
2.7 Participant Node Lifecycle
---------------------------------------------------------------
Backend MUST:
- Maintain persistent secure channel to Canton PN
- Auto-reconnect with exponential backoff
- NEVER continue match creation without confirmed CID
- Log all ledger exceptions
- Enter maintenance if ledger unstable

---------------------------------------------------------------
2.8 Ledger Error Model
---------------------------------------------------------------
Possible DAML assertion failures:
- amount must be positive
- insufficient available funds
- match must be in progress
- winner invalid

Backend MUST map failures to:
{
  "error": { "code": "...", "message": "..." }
}

---------------------------------------------------------------
2.9 Summary
---------------------------------------------------------------
The Ledger Layer:
- Guarantees settlement correctness  
- Stores immutable financial truth  
- Locks and unlocks CC stakes  
- Enforces fees  
- Works atomically  
- Never handles gameplay logic  
- Integrates with Matchmaking and Engine deterministically  



===============================================================
SECTION 3 — IDENTITY & SECURITY (FULL PRODUCTION VERSION)
===============================================================

# 3. Identity Architecture Overview
The platform uses a **non‑custodial, cryptographic identity model** with:

- Email + password  
- Ed25519 extended private key (128 hex chars)  
- Derived Ed25519 public key  
- One Canton PartyID per user  
- One UserIdentity contract on ledger  
- Zero private‑key storage server‑side  
- Mandatory signature‑based authorization for sensitive operations  

Identity is the foundation of:
- Authentication
- Authorization
- Anti‑cheat protections  
- Ledger operations  
- Stake validation  
- Session integrity  

---------------------------------------------------------------
3.1 Private Key Format (MANDATORY)
---------------------------------------------------------------
Users MUST receive a **128‑hex Ed25519 extended private key**, generated on the frontend.

Example:
```
ecb6f1acfea57765d849a86eb792fc9d303058e2962d5841f54d6fda025b07b03199ce05f9c85f0692a6d0560cad1520cd70af3c8bd53b3cf85be5cfef0d2930
```

Rules:
- Backend MUST NEVER see or store the private key.
- Shown ONCE during onboarding.
- Must NOT be cached in localStorage, sessionStorage, IndexedDB, cookies, or anywhere persistent.
- Only acceptable storage is physical note or password manager.

---------------------------------------------------------------
3.2 Public Key Derivation
---------------------------------------------------------------
Frontend derives the public key:

```
publicKey = Ed25519_Derive(publicKeyFromPrivate(privateKey))
```

Public key:
- 64 hex chars
- Stored in backend DB
- Written into UserIdentity on ledger

Backend uses it to verify signatures.

---------------------------------------------------------------
3.3 UserIdentity DAML Template
---------------------------------------------------------------
template UserIdentity
  with
    owner     : Party
    userId    : Text
    publicKey : Text
  where
    signatory owner

Purpose:
- Binds user → PartyID
- Ensures every Party has one public key
- Enables signature validation across backend workflows

---------------------------------------------------------------
3.4 Login Flow & Private Key Challenge
---------------------------------------------------------------
Normal login:
- Email + password → sessionToken

If password is wrong:
- Next login attempt MUST require privateKey.

Flow:
1. Wrong password attempt sets `mustProveIdentity = true`
2. Next login requires:
   ```
   email
   password
   privateKey
   ```
3. Backend verifies:
   ```
   Ed25519(publicKeyFromPrivate(privateKey)) == storedPublicKey
   ```

Purpose:
- Prevent brute‑force
- Mitigate compromised email/password attacks

---------------------------------------------------------------
3.5 Single Active Session Invariant
---------------------------------------------------------------
Rules:
- Only ONE active session allowed.
- New login invalidates old session.
- Prevents multi‑instance cheating, ghost sessions, and stake duplication.

If an old session sends a request:
```
ERROR: SESSION_NOT_ACTIVE
```

---------------------------------------------------------------
3.6 Signature‑Based Authorization (Mandatory)
---------------------------------------------------------------
For sensitive operations:
- Stake-intent authorization
- Withdrawal confirmation (optional)
- Password-failure login
- Matchmaking entry (when stake proof required)

Flow:
1. Backend sends nonce
2. Frontend signs:
   ```
   signature = Sign(privateKey, nonce)
   ```
3. Backend verifies:
   ```
   Verify(publicKey, signature, nonce)
   ```

No private key ever transmitted.

---------------------------------------------------------------
3.7 Anti‑Cheat Identity Rules
---------------------------------------------------------------
Identity layer blocks:
- Multi-accounting  
- Session-switch abuse  
- Rapid join/leave pool cycling  
- Opponent farming  
- Stake duplication  
- Replay attacks  

Mechanisms:
- Single session invariant  
- Mandatory signature on stake  
- Private-key challenge on password failure  
- Device anomaly detection  
- Ledger-bound identity (one Party per user)

---------------------------------------------------------------
3.8 No Key Recovery Policy (MANDATORY)
---------------------------------------------------------------
Canton’s security model prohibits private-key recovery.

If user loses privateKey:
- Login still possible
- But staking, withdrawals, signatures → impossible
- No override allowed
- No developer or admin may bypass
- No ledger rewriting allowed

This guarantees:
- Anti‑fraud  
- Anti‑collusion  
- Regulatory neutrality  
- Zero administrative trust requirement  

---------------------------------------------------------------
3.9 Compromise Threat Model
---------------------------------------------------------------

### Scenario 1 — Email compromised
Attacker lacks private key → cannot stake or withdraw.

### Scenario 2 — Private key compromised
Attacker lacks email/password → cannot log in.

### Scenario 3 — Email + password compromised
Still cannot perform financial actions without private key.

### Scenario 4 — Password + private key compromised
Attacker still needs sessionToken → mitigated by single-session rule.

### Scenario 5 — All three compromised
Extremely unlikely; rate limiting and session invalidation provide final barrier.

---------------------------------------------------------------
3.10 Identity Invariants (Hard Enforcement Rules)
---------------------------------------------------------------
1. Exactly one PartyID per user.  
2. Exactly one public key per user.  
3. Private key NEVER stored.  
4. Public key MUST match UserIdentity contract.  
5. All signatures MUST be Ed25519‑verified server-side.  
6. Stake-intents require matching session & signature rules.  
7. Ledger never handles private keys.  
8. Session tokens MUST rotate on login.  
9. No user may enter matchmaking without stake signature.  
10. No duplicated or mismatched public keys allowed.  

---------------------------------------------------------------
3.11 Summary
---------------------------------------------------------------
The identity layer ensures:
- Non‑custodial cryptographic authentication  
- Anti‑cheat protection  
- Safe staking  
- Strong ledger integrity  
- Total user sovereignty  
- High-level security without KYC  

This system is compatible with:
- Local development  
- Full production deployment  
- DevNet → MainNet transition  
- All Canton identity standards  



===============================================================
SECTION 4 — USD → CC STAKE MODEL & PRICE CONVERSION SYSTEM
===============================================================

# 4. Overview
Users select USD-based stake tiers, but all financial operations settle in **CC (Canton Network Token)**.  
Stake tiers are:

$5, $10, $25, $50, $100, $250, $500, $750, $1000

The system MUST:
- Fetch CC price live  
- Convert USD → CC deterministically  
- Enforce Decimal(10) precision  
- Use CMC as primary source  
- Use CoinGecko as fallback  
- Reject stake creation if both feeds fail  
- Lock CC on ledger after matchmaking  
- Guarantee atomic settlement  

This is one of the platform’s most financially sensitive components.

---------------------------------------------------------------
4.1 Price Feed Requirements
---------------------------------------------------------------
Primary: **CoinMarketCap API**
Fallback: **CoinGecko API**

Rules:
- Backend MUST attempt CMC first
- If CMC fails → immediately try CoinGecko
- If BOTH fail → stake-intent creation MUST fail

Error returned:
```
CC_PRICE_FEED_UNAVAILABLE
```

---------------------------------------------------------------
4.2 CC Price Response Format
---------------------------------------------------------------
Backend returns:
```json
{
  "priceUsdPerCC": "string",
  "source": "CMC" | "COINGECKO",
  "timestamp": 1736212345
}
```

Price MUST be:
- A string, not float
- High precision
- Fresh (max 60s cache window)

---------------------------------------------------------------
4.3 USD → CC Conversion Formula
---------------------------------------------------------------
```
cc_needed = usd_tier / price_usd_per_cc
```

Example:
- CC price = $0.25
- Bet = $25
- cc_needed = 25 / 0.25 = 100 CC

---------------------------------------------------------------
4.4 Mandatory Decimal(10) Precision
---------------------------------------------------------------
Before using CC amount anywhere:
```
cc_needed_10dec = round(cc_needed, 10)
```

Format:
```
100.0000000000
70.5765310000
0.0500000000
```

Backend MUST:
- Use string-safe decimal arithmetic  
- NEVER use floating point  
- Store CC values as strings in DB  

---------------------------------------------------------------
4.5 Stake Intent Lifecycle
---------------------------------------------------------------
Each stake selection results in:

1. Fetch live CC price  
2. Convert USD → CC  
3. Validate balance  
4. Create stake-intent with:
   - usdTier  
   - ccNeeded  
   - priceUsdPerCC  
   - priceSource  
   - expiresAt  
   - status = "PENDING"

5. Require **signature-based stake authorization**
6. If signature checks out → status becomes "AUTHORIZED"
7. User may now join matchmaking

StakeIntent fields:
```
stakeIntentId
userId
usdTier
ccNeeded
priceUsdPerCC
priceSource
status
createdAt
expiresAt
```

---------------------------------------------------------------
4.6 Stake Expiration (TTL)
---------------------------------------------------------------
TTL formula:
```
expiresAt = now + (avg_game_duration + 2 minutes)
```

Example:
- Avg game = 7 minutes → TTL = 9 minutes

Expired intents → unusable.

---------------------------------------------------------------
4.7 Signature-on-Stake (Mandatory Security)
---------------------------------------------------------------
When user selects a stake tier AND confirms it:

Flow:
1. Backend generates nonce
2. Frontend signs nonce with private key
3. Backend verifies signature
4. If valid → stake-intent becomes AUTHORIZED

This prevents:
- Account stealing  
- Session hijacking  
- Unauthorized fund locking  

---------------------------------------------------------------
4.8 Balance Validation
---------------------------------------------------------------
Before authorizing stake-intent:
```
if vault.availableBalance < cc_needed_10dec:
    ERROR: INSUFFICIENT_BALANCE_CC
```

User CANNOT enter matchmaking with insufficient CC.

---------------------------------------------------------------
4.9 Matching & Ledger Locking
---------------------------------------------------------------
Once two users match:
- Backend creates MatchContract
- Ledger locks:
  - stakeCC from playerA lockedBalance
  - stakeCC from playerB lockedBalance
- stake-intent status becomes USED

This MUST happen before game begins.

---------------------------------------------------------------
4.10 Fee Model (5% Organizer Fee)
---------------------------------------------------------------
Fee:
```
fee = roundDecimal(stakeCC * 0.05, 10)
```

Distribution:
- Winner receives stakeCC - fee  
- Loser loses stakeCC  
- FeeVault gets fee  

---------------------------------------------------------------
4.11 Price Consistency Guarantee
---------------------------------------------------------------
Once stake-intent created:
- price snapshot is FROZEN  
- later price changes DO NOT affect CC required  
- settlement uses the snapshotted CC amount

Prevents:
- Front-running  
- Timing attacks  
- Price manipulation  

---------------------------------------------------------------
4.12 Error Model
---------------------------------------------------------------
Possible errors:
```
INVALID_STAKE_TIER
INSUFFICIENT_BALANCE_CC
STAKE_INTENT_EXPIRED
CC_PRICE_FEED_UNAVAILABLE
STAKE_ALREADY_USED
MAINTENANCE_MODE_ACTIVE
```

---------------------------------------------------------------
4.13 Idempotency Rules
---------------------------------------------------------------
- Stake-intent creation must have idempotency key  
- Ledger lock must use deterministic commandId  
- Retrying the same command MUST NOT duplicate funds  

---------------------------------------------------------------
4.14 Settlement Audit Log
---------------------------------------------------------------
Backend MUST store:
- stakeIntentId  
- priceUsdPerCC  
- priceSource  
- ccNeeded  
- usdTier  
- stake timestamp  
- settlement timestamp  
- winner  
- ledger transactionId  

---------------------------------------------------------------
4.15 Summary
---------------------------------------------------------------
The USD→CC Stake Model ensures:
- Accurate cross-currency conversion  
- Deterministic financial behavior  
- Zero floating-point error  
- End-to-end auditability  
- Fraud-proof staking  
- Full ledger consistency  
- Compatibility with DevNet and MainNet  



===============================================================
SECTION 5 — MATCHMAKING SYSTEM (CLAUDE 4.5 OPTIMIZED DIRECTIVES)
===============================================================

# 5. Matchmaking Overview
The matchmaking system MUST operate entirely **off-ledger**, except for the
final match creation which is ledger-locked.  
All real-time behavior MUST be deterministic, race-free, and concurrency-safe.

Claude MUST follow every directive below EXACTLY.

---------------------------------------------------------------
5.1 GLOBAL RULES (MUST / MUST NOT)
---------------------------------------------------------------
MUST:
- Match ONLY users with VALID + AUTHORIZED stake-intents.
- Verify stake signatures BEFORE entering pool.
- Bucket users STRICTLY by `usdTier` → because CC amounts differ.
- Use a SINGLE active matchmaking pool per tier.
- Apply strict FIFO pairing WITH anti-abuse delays.
- Use Redis or in-memory store for speed (Claude chooses based on environment).
- Create ledger match ONLY after BOTH players confirm pairing.
- Send live WebSocket events to both players.
- Use idempotent match creation keys.
- Lock CC on ledger BEFORE game starts.

MUST NOT:
- NEVER pair users across different tiers.
- NEVER call ledger before both users accept matchmaking.
- NEVER allow a user to join pool twice.
- NEVER allow pairing if user has active match.
- NEVER allow pairing if session invalid.
- NEVER allow pairing if maintenance mode active.

---------------------------------------------------------------
5.2 POOL STRUCTURE (ONE PER USD TIER)
---------------------------------------------------------------
Example:
```
matchmakingPools = {
  "USD_5":   Queue<User>,
  "USD_10":  Queue<User>,
  "USD_25":  Queue<User>,
  "USD_50":  Queue<User>,
  "USD_100": Queue<User>,
  "USD_250": Queue<User>,
  "USD_500": Queue<User>,
  "USD_750": Queue<User>,
  "USD_1000": Queue<User>
}
```

Each queue MUST store:
- userId  
- partyId  
- stakeIntentId  
- ccNeeded  
- signatureVerified: true  
- sessionToken  
- timestampJoined  

---------------------------------------------------------------
5.3 ENTERING THE POOL (STRICT VALIDATION)
---------------------------------------------------------------
Flow:
1. Backend validates user session.
2. Checks user has NO ACTIVE MATCH.
3. Validates stakeIntent.status == AUTHORIZED.
4. Validates stakeIntent NOT expired.
5. Verifies stake signature (already done earlier, re-check optional).
6. Adds user to tier bucket.
7. Emits WebSocket event:
```
MM_WAITING_FOR_OPPONENT
```

---------------------------------------------------------------
5.4 MATCH PAIRING LOGIC (FIFO + FAIRNESS)
---------------------------------------------------------------
Every tier queue behaves as follows:

Directive:
```
IF queue.length >= 2:
    Choose first two users (FIFO)
    Pair them
    Generate matchId (UUIDv7)
    Mark both users as "PENDING_PAIR_CONFIRMATION"
    Emit event to both clients
```

Event payload:
```
{
  "type": "MM_OPPONENT_FOUND",
  "matchId": "...",
  "opponentUserId": "...",
  "usdTier": 25,
  "ccNeeded": "100.0000000000"
}
```

---------------------------------------------------------------
5.5 PLAYER CONFIRMATION BEFORE LEDGER WRITE
---------------------------------------------------------------
Both players MUST confirm match.

Directive:
```
IF playerA confirms AND playerB confirms:
    Create MatchContract on ledger
    Lock CC stake for both users
    Emit GAME_START_READY
ELSE IF one player rejects:
    Destroy pairing
    Move remaining user back to pool head (with anti-abuse delay)
```

Prevent race conditions:
- Confirmation window = 20 seconds
- If time expires → dissolve pairing

---------------------------------------------------------------
5.6 LEDGER-FIRST MATCH CREATION
---------------------------------------------------------------
Once both confirm:

1. Backend sends deterministic `commandId = matchId`.
2. Ledger creates `MatchContract`.
3. Ledger locks:
   - stakeCC from playerA
   - stakeCC from playerB
4. Backend stores `matchRecord`.
5. Engine session opens.
6. Emit WebSocket:
```
GAME_BEGIN
```

---------------------------------------------------------------
5.7 TIMEOUT & LEAVE RULES
---------------------------------------------------------------
If a user leaves pool:
```
REMOVE_FROM_POOL
EMIT: MM_LEFT_POOL
```

If user disconnects after pairing:
- 20s grace period
- If not reconnected → match dissolves  
- Opponent returned to pool (with 3s anti-abuse delay)

If user disconnects during game:
- GameEngine handles reconnection
- Not matchmaking’s responsibility

---------------------------------------------------------------
5.8 MAINTENANCE MODE BEHAVIOR
---------------------------------------------------------------
Directive:
```
IF maintenanceMode == ACTIVE:
    Block new pool entries
    Block confirmations
    Allow ongoing matches
    Allow rejoin of ongoing matches
    Allow withdrawals
```

Event:
```
MM_MAINTENANCE_ACTIVE
```

---------------------------------------------------------------
5.9 IDEMPOTENCY RULES
---------------------------------------------------------------
- `matchId` MUST uniquely identify ledger submission.
- Retrying ledger submission MUST NOT create duplicate matches.
- Pool removal MUST be atomic.
- Pair confirmation MUST use atomic check-and-set.

---------------------------------------------------------------
5.10 CONCURRENCY & RACE GUARDS
---------------------------------------------------------------
Claude MUST enforce:

- Mutex lock per tier queue  
- Atomic pop for 2-user pairing  
- Confirmation state machine:
  ```
  WAITING → CONFIRMED → READY_FOR_LEDGER
  ```
- No direct ledger calls before READY_FOR_LEDGER state
- Eliminate double pairing:
  ```
  user.activeMatchId != null → block pool join
  ```

---------------------------------------------------------------
5.11 EVENT MODEL (WEBSOCKET)
---------------------------------------------------------------
All matchmaking events MUST be WebSocket-based.

Events include:
- MM_WAITING_FOR_OPPONENT  
- MM_OPPONENT_FOUND  
- MM_CONFIRMATION_REQUIRED  
- MM_PAIR_DISSOLVED  
- MM_LEFT_POOL  
- GAME_BEGIN (after ledger lock)  
- ERROR events  

Payload MUST contain deterministic fields:
```
eventType
matchId
userId
timestamp
```

---------------------------------------------------------------
5.12 SUMMARY DIRECTIVES
---------------------------------------------------------------
Claude MUST implement matchmaking as:

- Deterministic  
- Ledger-safe  
- FIFO-fair  
- Signature-gated  
- Price-consistent  
- Race-condition-proof  
- Concurrency-controlled  
- Production-ready  
- Local-dev runnable  

This matchmaking system MUST integrate seamlessly with:
- StakeIntent model
- Ledger lock flow
- Real-time UTTT Engine
- Identity/session rules



===============================================================
SECTION 6 — REAL‑TIME GAME ENGINE (CLAUDE 4.5 OPTIMIZED DIRECTIVES)
===============================================================

# 6. Real‑Time Engine Overview
The Ultimate Tic‑Tac‑Toe (UTTT) engine MUST operate **fully off‑ledger**, with:

- Deterministic server‑authoritative logic  
- Zero client trust  
- Illegal move rejection  
- Full rule enforcement for sub‑boards  
- Replayability for audits  
- Recoverability after disconnect  
- No randomness  
- No timing‑based gameplay logic  
- Strict turn‑based rules  

Claude MUST reproduce this EXACT engine structure.

---------------------------------------------------------------
6.1 GLOBAL RULES (MUST / MUST NOT)
---------------------------------------------------------------
MUST:
- Run engine ONLY on backend.
- Accept moves ONLY from authenticated WebSocket sessions.
- Validate EVERY move using deterministic rules.
- Reject illegal moves explicitly.
- Store move log for full replay.
- Provide complete state snapshot after every move.
- Allow reconnect & resume using last authoritative state.
- End games deterministically (win/draw).
- Hash full game state for integrity audits.

MUST NOT:
- NEVER trust client for move validity.
- NEVER allow two moves in one turn.
- NEVER allow incorrect sub‑board targeting.
- NEVER store gameplay state on ledger.
- NEVER allow out‑of‑order move execution.
- NEVER allow clients to override server‑computed state.

---------------------------------------------------------------
6.2 ENGINE STATE MODEL
---------------------------------------------------------------
Engine state MUST store:

```
gameId
playerA
playerB
currentTurn (A or B)
globalBoard[3][3]        # each cell: EMPTY | A | B
localBoards[9][3][3]     # 9 sub-boards
nextTargetBoardIndex     # 0-8 or -1 for "free choice"
moves[]                  # ordered list of moves
winner (null | A | B)
status (PENDING | IN_PROGRESS | FINISHED)
lastUpdatedAt
```

Move object:
```
{
  player: "A" | "B",
  globalRow: 0-2,
  globalCol: 0-2,
  localRow: 0-2,
  localCol: 0-2,
  targetBoardIndex: 0-8,
  moveNumber: int
}
```

---------------------------------------------------------------
6.3 MOVE VALIDATION LOGIC (MANDATORY)
---------------------------------------------------------------
Move M is valid IFF:

1. **Correct Turn**
```
M.player == currentTurn
```

2. **Target Board Rule**
```
nextTargetBoardIndex == -1  → any board allowed
else → M.targetBoardIndex == nextTargetBoardIndex
```

3. **Cell Must Be Empty**
```
localBoards[M.targetBoardIndex][localRow][localCol] == EMPTY
```

4. **Board Must Not Be Completed**
If board is already globally won or drawn:
```
ILLEGAL_MOVE: BOARD_ALREADY_COMPLETE
```

5. **Global Coordinates Consistent With Sub‑Board Index**
```
globalRow = targetBoardIndex // 3
globalCol = targetBoardIndex % 3
```

If any condition fails:
```
REJECT_MOVE
```

---------------------------------------------------------------
6.4 APPLYING A MOVE (STATE TRANSITION)
---------------------------------------------------------------
If valid:

1. Mark local cell with player symbol  
2. Recompute sub‑board win/draw  
3. Update global board if sub‑board wins  
4. Push move to move log  
5. Recompute global win/draw  
6. Compute nextTargetBoardIndex:

```
nextTargetBoardIndex = localRow * 3 + localCol
IF that board is fully complete:
    nextTargetBoardIndex = -1   # free choice
```

7. Switch turn:
```
currentTurn = (currentTurn == A) ? B : A
```

8. Send updated state to both players via WebSocket

---------------------------------------------------------------
6.5 WIN / DRAW DETECTION RULES
---------------------------------------------------------------
Sub‑board win:
- 3 in a row (horizontal, vertical, diagonal)

Sub‑board draw:
- No empty cells AND no winner

Global win:
- A/B wins 3-in-row on globalBoard

Global draw:
- All sub‑boards complete AND no global winner

When global win or draw occurs:
```
status = FINISHED
winner = A / B / null
```

---------------------------------------------------------------
6.6 ILLEGAL MOVE REJECTION MODEL
---------------------------------------------------------------
If illegal:
Backend responds:
```
{
  "event": "ILLEGAL_MOVE",
  "reason": "...",
  "state": <authoritative_state>
}
```

Client MUST NOT override server state.

---------------------------------------------------------------
6.7 RECONNECT & STATE REBUILD
---------------------------------------------------------------
When a player reconnects:

Backend MUST send:
```
{
  "event": "GAME_STATE_REBUILD",
  "gameId": "...",
  "state": <full_state_snapshot>,
  "moves": <full_move_list>,
}
```

This ensures:
- Zero desync  
- Perfect resume  
- Cheat-resistant state reconstruction  

---------------------------------------------------------------
6.8 GAME HASHING (AUDIT INTEGRITY)
---------------------------------------------------------------
After every move:
```
gameHash = SHA256(JSON.stringify(full_state))
```

Store:
- moveNumber  
- gameHash  
- timestamp  

This provides:
- Anti‑tamper checks  
- Deterministic audit trail  

---------------------------------------------------------------
6.9 MODEL A ARCHITECTURE (MANDATORY)
---------------------------------------------------------------
Claude MUST use **Model A**:
- Engine is 100% off‑ledger  
- Only final settlement touches ledger  
- Ledger NEVER stores move history  
- No latency-sensitive features on ledger  

---------------------------------------------------------------
6.10 ANTI‑CHEAT ENGINE GUARDS
---------------------------------------------------------------
Engine MUST enforce:

- Signature‑verified identity  
- One active session  
- Player cannot move twice  
- Player cannot move out-of-turn  
- Player cannot move on forbidden board  
- Player cannot modify targetBoardIndex  
- Player cannot send fake moveNumbers  
- No race moves (atomic locking per game)

---------------------------------------------------------------
6.11 ENGINE STATE MACHINE
---------------------------------------------------------------
```
PENDING → IN_PROGRESS → FINISHED
```

Transitions:

- Created → PENDING  
- First move → IN_PROGRESS  
- Global win/draw → FINISHED  
- FINISHED → no further moves allowed  

---------------------------------------------------------------
6.12 TIMEOUT RULES (SERVER-AUTHORITY)
---------------------------------------------------------------
If a player disconnects:
- Give 60 seconds grace period
- If fails to reconnect:
  - Opponent wins by timeout
  - status = FINISHED

---------------------------------------------------------------
6.13 SUMMARY DIRECTIVES
---------------------------------------------------------------
Claude MUST implement the engine as:

- Deterministic  
- Server-authoritative  
- Strict rule‑enforced  
- Cheat‑resistant  
- Reconnect‑safe  
- Ledger‑isolated  
- Fully auditable  
- Production‑ready  
- Local‑dev runnable  

This engine integrates with:
- Identity layer  
- Matchmaking system  
- Stake & ledger settlement  
- WebSocket models  



===============================================================
SECTION 7 — BACKEND API CONTRACT LAYER
(CLAUDE 4.5 OPTIMIZED DIRECTIVES — PRODUCTION READY)
===============================================================

# 7. Overview
The backend exposes a **strict, deterministic API** over REST + WebSocket.

Claude MUST implement these endpoints EXACTLY as defined here.

The API layer handles:
- Authentication  
- Identity enforcement  
- Stake-intent creation  
- USD→CC conversion  
- Matchmaking entry  
- Match pairing confirmation  
- Real-time engine move submission  
- Game state rebuilding  
- Maintenance mode enforcement  
- Ledger settlement triggers  

---------------------------------------------------------------
7.1 GLOBAL API RULES
---------------------------------------------------------------
MUST:
- Require sessionToken for ALL endpoints except /auth/*
- Validate sessionToken against single-active-session rule
- Respond using deterministic JSON schemas only
- Use HTTP status codes consistently
- Reject requests if maintenance mode active (EXCEPT ongoing matches)
- Use idempotency keys for financial/ledger-related calls
- Enforce Ed25519 signature validation where required

MUST NOT:
- NEVER accept floating‑point numbers in APIs  
- NEVER expose private keys  
- NEVER allow stake-intent use in more than one match  
- NEVER allow users to join matchmaking when they have an active match  
- NEVER accept WebSocket messages without session binding  

---------------------------------------------------------------
7.2 AUTHENTICATION ENDPOINTS
---------------------------------------------------------------

### POST /auth/register
Request:
```
{
  "email": "...",
  "password": "...",
  "privateKey": "<128 hex>",
  "publicKey": "<64 hex>"
}
```

Response:
```
{ "sessionToken": "...", "userId": "..." }
```

Rules:
- Store publicKey in DB + UserIdentity ledger contract
- Show privateKey ONLY once on frontend (never send again)

### POST /auth/login
Request:
```
{ "email": "...", "password": "..." }
```

If password failed previously:
```
{ "email": "...", "password": "...", "privateKey": "<128 hex>" }
```

Response:
```
{ "sessionToken": "...", "userId": "..." }
```

### POST /auth/logout
Invalidates current session.

---------------------------------------------------------------
7.3 USER VAULT API
---------------------------------------------------------------

### GET /vault/me
Response:
```
{
  "availableCC": "string",
  "lockedCC": "string"
}
```

### POST /vault/deposit
(Off-ledger simulation for local-dev; on real nodes this interacts with wallet providers.)

```
{
  "amountCC": "string"
}
```

### POST /vault/withdraw
Requires Ed25519 signature for high-security withdrawal:
Request:
```
{
  "amountCC": "...",
  "nonce": "...",
  "signature": "..."
}
```

---------------------------------------------------------------
7.4 STAKE-INTENT API
---------------------------------------------------------------

### POST /stake-intent/create
Request:
```
{
  "usdTier": 5 | 10 | 25 | 50 | 100 | 250 | 500 | 750 | 1000
}
```

Backend steps:
1. Fetch CC price from CMC  
2. Fallback to CoinGecko if needed  
3. Convert USD → CC deterministically  
4. Apply Decimal(10) rounding  
5. Validate balance  
6. Create stakeIntent (status = PENDING)

Response:
```
{
  "stakeIntentId": "...",
  "usdTier": 25,
  "ccNeeded": "100.0000000000",
  "priceUsdPerCC": "0.2500000000",
  "priceSource": "CMC",
  "expiresAt": 1736212345
}
```

### POST /stake-intent/authorize
User signs a nonce.

Request:
```
{
  "stakeIntentId": "...",
  "nonce": "...",
  "signature": "..."
}
```

Response:
```
{ "status": "AUTHORIZED" }
```

Rules:
- MUST verify signature matches UserIdentity public key.

---------------------------------------------------------------
7.5 MATCHMAKING API
---------------------------------------------------------------

### POST /matchmaking/join
Request:
```
{
  "stakeIntentId": "...",
  "usdTier": 25
}
```

Response:
```
{ "status": "WAITING", "queuePosition": 1 }
```

Validation:
- Check AUTHORIZED stakeIntent  
- Check stakeIntent NOT expired  
- Check no active match  
- Add user to correct tier queue  

### POST /matchmaking/leave
Removes user from queue.

Response:
```
{ "status": "LEFT_POOL" }
```

### POST /matchmaking/confirm
Used when both players must accept the pairing.

Request:
```
{ "matchId": "..." }
```

Response:
```
{ "status": "CONFIRMED" }
```

When BOTH confirm:
- Backend creates ledger MatchContract  
- Returns:
```
{ "status": "READY_FOR_GAME" }
```

---------------------------------------------------------------
7.6 GAME ENGINE API
---------------------------------------------------------------

### POST /game/move
Request:
```
{
  "matchId": "...",
  "globalRow": 0-2,
  "globalCol": 0-2,
  "localRow": 0-2,
  "localCol": 0-2,
  "moveNumber": int
}
```

Response:
```
{
  "event": "MOVE_ACCEPTED",
  "state": <authoritative_state>
}
```

If illegal:
```
{
  "event": "ILLEGAL_MOVE",
  "reason": "...",
  "state": <authoritative_state>
}
```

### GET /game/state/:matchId
Returns full rebuild snapshot.

---------------------------------------------------------------
7.7 SETTLEMENT API (LEDGER)
---------------------------------------------------------------

### POST /settlement/submit
Called ONLY by backend after game result.

Request:
```
{
  "matchId": "...",
  "winner": "A" | "B"
}
```

Backend:
- Submits SettleMatch to ledger
- Unlocks loser stake
- Credits winner stake
- Credits organizer fee

Response:
```
{ "status": "SETTLED", "transactionId": "..." }
```

---------------------------------------------------------------
7.8 MAINTENANCE MODE API
---------------------------------------------------------------

### POST /admin/maintenance/enable
### POST /admin/maintenance/disable

Behaviour:
- Block matchmaking join  
- Block confirmations  
- Allow withdrawals  
- Allow ongoing matches  

Response:
```
{ "mode": "ACTIVE" | "INACTIVE" }
```

---------------------------------------------------------------
7.9 ERROR MODEL (MANDATORY)
---------------------------------------------------------------

Errors MUST use:
```
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable explanation"
  }
}
```

Possible codes:
```
INVALID_SESSION
INSUFFICIENT_BALANCE_CC
STAKE_INTENT_EXPIRED
MM_ALREADY_IN_QUEUE
MM_NO_ACTIVE_MATCH
MM_MAINTENANCE_ACTIVE
ILLEGAL_MOVE
GAME_NOT_FOUND
LEDGER_FAILURE
```

---------------------------------------------------------------
7.10 RATE LIMITING (SECURITY)
---------------------------------------------------------------
Claude MUST implement:
- 5 req/sec for normal users
- Additional stricter limits for:
  - /stake-intent/*
  - /withdraw
  - /matchmaking/confirm
  - /game/move

---------------------------------------------------------------
7.11 SUMMARY DIRECTIVES
---------------------------------------------------------------
Claude MUST implement the API layer as:

- Deterministic  
- Immutable schemas  
- Signature-enforced  
- Ledger-safe  
- Matchmaking-safe  
- Engine-safe  
- Production-ready  
- Local-dev runnable in WSL2  

API layer integrates with:
- Identity model  
- Stake-intent flow  
- Matchmaking system  
- Real-time game engine  
- Ledger settlement  



===============================================================
SECTION 8 — FULL TEST CASE SUITE
(CLAUDE 4.5 OPTIMIZED DIRECTIVES)
===============================================================

# 8. Overview
Claude MUST implement a complete automated test suite covering:

- UTTT Game Engine  
- Matchmaking  
- Stake & Ledger Flow  
- Identity & Security  
- API Layer  
- WebSocket Reliability  
- USD→CC Conversion  
- Maintenance Mode  

Tests MUST be deterministic, reproducible, and runnable in WSL2 local dev.

---------------------------------------------------------------
8.1 ENGINE TESTS (MANDATORY)
---------------------------------------------------------------

### TEST-E01 — Wrong Player Moves Out of Turn
Assert:
```
ILLEGAL_MOVE_WRONG_PLAYER
```

### TEST-E02 — Occupied Cell Move
Expect illegal.

### TEST-E03 — Wrong Target Board Enforcement
nextTargetBoardIndex != attemptedSubBoard → illegal.

### TEST-E04 — Sub-board Win Detection
Engine must detect row/col/diag wins.

### TEST-E05 — Global Win Detection
Three sub-boards forming a line → correct winner.

### TEST-E06 — Global Draw Detection
All sub-boards complete, no global winner.

### TEST-E07 — Move Log Replay
Replaying moves MUST produce identical final state + hash.

### TEST-E08 — Reconnect State Restore
Simulate disconnect → state rebuild MUST match server state.

### TEST-E09 — Timeout Handling
Player fails to move in N seconds → opponent wins.

---------------------------------------------------------------
8.2 MATCHMAKING TESTS
---------------------------------------------------------------

### TEST-M01 — FIFO Behavior
Insert 3 users → 1&2 pair, 3 waits.

### TEST-M02 — Cross-Tier Block
USD_25 user MUST NOT match with USD_10 user.

### TEST-M03 — Signature Required
Attempt join without signature → reject.

### TEST-M04 — StakeIntent Expired
Expired stakeIntent → reject.

### TEST-M05 — User in Active Match Cannot Reenter Queue
Block immediately.

### TEST-M06 — Confirmation Timeout
One player fails to confirm → dissolve pairing.

### TEST-M07 — Maintenance Mode Blocking
join → MUST fail  
confirm → MUST fail  
ongoing matches → must proceed normally

---------------------------------------------------------------
8.3 LEDGER & SETTLEMENT TESTS
---------------------------------------------------------------

### TEST-L01 — Ledger Locking Behavior
LockedBalance MUST increase correctly.

### TEST-L02 — Fee Calculation Correctness
Fee = stakeCC * 0.05 (Decimal(10)).

### TEST-L03 — Winner Settlement
Winner availableBalance increases by net stake.

### TEST-L04 — Loser Deduction
Loser loses stakeCC.

### TEST-L05 — Idempotent Settlement
Retry same commandId → MUST NOT double-settle.

### TEST-L06 — Atomicity
All settlement components MUST succeed or none.

---------------------------------------------------------------
8.4 USD→CC PRICE CONVERSION TESTS
---------------------------------------------------------------

### TEST-P01 — CMC Success
Correct conversion & rounding.

### TEST-P02 — CMC Failure → CoinGecko Fallback
Test fallback path.

### TEST-P03 — Both Fail → Reject StakeIntent
Expect:
```
CC_PRICE_FEED_UNAVAILABLE
```

### TEST-P04 — Decimal Precision
Ensure EXACT Decimal(10) output.

---------------------------------------------------------------
8.5 IDENTITY & SECURITY TESTS
---------------------------------------------------------------

### TEST-I01 — Wrong Password → Requires Private Key
mustProveIdentity = true.

### TEST-I02 — Private Key Mismatch
Reject password recovery login.

### TEST-I03 — Signature Verification
Nonce signed with wrong private key → reject.

### TEST-I04 — Single Session Rule
Second login invalidates first.

### TEST-I05 — Session Token Rotation
Each login MUST generate new token.

---------------------------------------------------------------
8.6 API LAYER TESTS
---------------------------------------------------------------

### TEST-A01 — Authentication Responses
Verify schemas match contract EXACTLY.

### TEST-A02 — Missing Fields → Proper Error
Expect structured error JSON.

### TEST-A03 — Rate Limiting Enforcement
Exceed threshold → error.

### TEST-A04 — Maintenance Responses
join / confirm MUST reject.

### TEST-A05 — Move API Illegal Move
Illegal inputs → MUST include authoritative state.

---------------------------------------------------------------
8.7 WEBSOCKET RELIABILITY TESTS
---------------------------------------------------------------

### TEST-WS01 — Duplicate Messages
Ensure idempotent move handling.

### TEST-WS02 — Out-of-Order Messages
Dropped or ignored appropriately.

### TEST-WS03 — Reconnect Sync
Full state snapshot must match server.

### TEST-WS04 — Event Ordering
MM_OPPONENT_FOUND MUST precede MM_CONFIRMATION_REQUIRED.

---------------------------------------------------------------
8.8 SECURITY / EXPLOIT TESTS
---------------------------------------------------------------

### TEST-S01 — Stake Replay Attack
Reusing stakeIntent MUST fail.

### TEST-S02 — Cross-Account Signature Attack
Signature from account A MUST NOT authorize B.

### TEST-S03 — Tampered Move Packet
Backend must reject + preserve state.

### TEST-S04 — Confirm Without Being Paired
Reject with:
```
MM_CONFIRM_INVALID
```

---------------------------------------------------------------
8.9 SUMMARY
---------------------------------------------------------------
Claude MUST generate:

- Jest / Go / Rust / Python test suites (depending on chosen stack)  
- Full coverage for matchmaking, staking, engine, and settlement  
- Deterministic test harness  
- Local DevNet-friendly flows  
- No randomness  
- Exact invariants as described  



===============================================================
SECTION 9 — MAINTENANCE MODE & OPERATIONAL POLICIES
(CLAUDE 4.5 OPTIMIZED DIRECTIVES)
===============================================================

# 9. Overview
Maintenance Mode is a **global operational state** that ensures safe deployments,
ledger migrations, backend updates, and emergency interventions without causing
financial inconsistency or gameplay corruption.

Claude MUST implement maintenance behavior EXACTLY as defined below.

---------------------------------------------------------------
9.1 GLOBAL RULES
---------------------------------------------------------------
MUST:
- Block NEW matchmaking entries
- Block confirmation actions
- Allow ONGOING MATCHES to continue
- Allow reconnects into active matches
- Allow withdrawals (unless strict mode enabled)
- Allow settlement for active games
- Send live WebSocket notifications
- Prevent any ledger write EXCEPT settlement

MUST NOT:
- NEVER allow stake-intents to be created
- NEVER allow stake-intents to be authorized
- NEVER allow new match creation
- NEVER interrupt an active match
- NEVER deactivate maintenance without updating global state

---------------------------------------------------------------
9.2 ACTIVATION FLOW
---------------------------------------------------------------
Admin calls:
```
POST /admin/maintenance/enable
```

Behavior:
- matchmaking.join → reject  
- matchmaking.confirm → reject  
- stake-intent.create → reject  
- stake-intent.authorize → reject  

Emit:

```
MM_MAINTENANCE_ACTIVE
```

---------------------------------------------------------------
9.3 DEACTIVATION FLOW
---------------------------------------------------------------
Admin calls:
```
POST /admin/maintenance/disable
```

System transitions to:

```
MM_OPERATIONAL
```

All blocked operations resume instantly.

---------------------------------------------------------------
9.4 ONGOING MATCHES (ALWAYS ALLOWED)
---------------------------------------------------------------
Ongoing matches MUST NOT be affected.

During maintenance:
- Real-time engine runs normally
- Moves accepted
- Reconnect allowed
- Game state rebuild allowed
- Settlement at game end allowed

This ensures:
- No corrupted matches  
- No abandoned stakes  
- No forced forfeits  

---------------------------------------------------------------
9.5 NEW FINANCIAL OPERATIONS (BLOCKED)
---------------------------------------------------------------
During maintenance, block:
- New stake-intents  
- Authorizations  
- Matchmaking  
- Pool entry  
- Player pairing  
- Ledger match creation  

---------------------------------------------------------------
9.6 WITHDRAWAL MODES
---------------------------------------------------------------
Two modes exist:

### Mode A — Standard (Recommended)
Withdrawals allowed.

### Mode B — Strict
Withdrawals REJECTED.

If strict mode:
```
WITHDRAWALS_DISABLED_DURING_MAINTENANCE
```

---------------------------------------------------------------
9.7 DISASTER RECOVERY MODE (DRM)
---------------------------------------------------------------
If severe failure occurs:

- Ledger desync  
- Node instability  
- Replay engine mismatch  
- Game hash integrity failure  

System MUST enter DRM:

DRM Behavior:
- NO ledger writes allowed
- Gameplay pauses (moves rejected)
- Reconnect allowed only for viewing
- Admin intervention required to exit DRM

Event:
```
SYSTEM_IN_RECOVERY
```

---------------------------------------------------------------
9.8 SAFE DEPLOYMENT WORKFLOW
---------------------------------------------------------------
1. Admin enables maintenance  
2. Wait until no users are in pool  
3. Ongoing matches continue normally  
4. Deploy the backend update  
5. Restart services  
6. Ledger health check  
7. Disable maintenance  
8. System returns to full availability  

---------------------------------------------------------------
9.9 ALERTING & MONITORING
---------------------------------------------------------------
System MUST produce alerts for:
- Unexpected maintenance activation  
- DRM activation  
- Prolonged maintenance  
- Ledger instability  
- Price feed instability  
- Matchmaking queue anomalies  

---------------------------------------------------------------
9.10 AUDITABILITY REQUIREMENTS
---------------------------------------------------------------
Maintenance mode transitions MUST be logged with:
- adminId  
- timestamp  
- reason  
- system version  

---------------------------------------------------------------
9.11 SUMMARY DIRECTIVES
---------------------------------------------------------------
Claude MUST implement maintenance mode as:

- Deterministic  
- Safe for all financial operations  
- Non-intrusive for active matches  
- Concurrency-safe  
- Disaster-ready  
- Fully observable  

Maintenance mode integrates with:
- Stake-intent flow  
- Matchmaking pool  
- Engine reconnection model  
- Ledger settlement logic  



===============================================================
SECTION 10 — MASTER META-INSTRUCTIONS FOR CLAUDE 4.5
(FINAL SYSTEM-WIDE IMPLEMENTATION PROTOCOL)
===============================================================

# 10. Purpose of This Section
This section instructs **Claude 4.5 HOW to use this document** when generating
the full production-ready system.  
It defines:

- The execution rules  
- The architecture selection  
- The allowed technologies  
- The implementation order  
- The folder structure  
- The environment variables  
- The deployment workflows  
- The constraints Claude MUST obey  

These directives override all defaults Claude may assume.

Claude MUST follow EVERYTHING here EXACTLY.

---------------------------------------------------------------
10.1 CLAUDE MUST READ THE ENTIRE DOCUMENT FIRST
---------------------------------------------------------------
Before generating ANY code, Claude MUST:

1. Load the ENTIRE 10_full_combined_prompt.md file  
2. Treat it as the **authoritative specification**  
3. Never contradict ANY rule in ANY section  

Directive:
```
Claude MUST NOT generate code until the entire document is read and internalized.
```

---------------------------------------------------------------
10.2 ALLOWED TECHNOLOGY STACK (MANDATORY)
---------------------------------------------------------------
Claude MUST use:

### FRONTEND
- Next.js (latest)
- React (latest)
- TypeScript
- TailwindCSS
- WebSocket client

### BACKEND
- Node.js (latest LTS)
- TypeScript
- WebSocket server
- Express.js OR Next.js Route Handlers
- Prisma ORM
- PostgreSQL

### GAME ENGINE
- Pure TypeScript deterministic engine
- No randomness
- No physics libraries

### LEDGER
- DAML smart contracts
- Canton Participant Node connection
- Ledger API gRPC client

### INFRASTRUCTURE
- Docker
- Docker Compose
- WSL2 Ubuntu 22.04 on Windows
- Linux-native commands ONLY

Claude MUST NOT:
- Use Windows-native commands  
- Use PowerShell  
- Use MongoDB, Redis unless explicitly allowed (Redis allowed for matchmaking queues)
- Modify ledger templates beyond spec  

---------------------------------------------------------------
10.3 PROJECT STRUCTURE (MANDATORY)
---------------------------------------------------------------
Claude MUST output the following folder structure:

```
project-root/
  backend/
    src/
      api/
      engine/
      matchmaking/
      ledger/
      identity/
      websocket/
      utils/
    prisma/
    package.json
    tsconfig.json
    Dockerfile
  frontend/
    app/
    components/
    hooks/
    lib/
    public/
    package.json
    tsconfig.json
    Dockerfile
  docker-compose.yml
  README.md
```

---------------------------------------------------------------
10.4 ENVIRONMENT VARIABLES
---------------------------------------------------------------
Claude MUST generate a `.env.example` containing:

```
DATABASE_URL=...
CMC_API_KEY=...
COINGECKO_URL=https://api.coingecko.com/api/v3/simple/price
CANTON_PARTICIPANT_HOST=localhost
CANTON_PARTICIPANT_PORT=5011
WS_SERVER_URL=ws://localhost:8080
JWT_SECRET=...
```

---------------------------------------------------------------
10.5 IMPLEMENTATION ORDER (MANDATORY)
---------------------------------------------------------------
Claude MUST generate code in this strict order:

1. **Ledger layer (DAML templates)**
2. **Backend schema & models (Prisma)**
3. **Identity + Session layer**
4. **USD→CC staking system**
5. **Matchmaking (backend only)**
6. **Real-time Game Engine**
7. **WebSocket server**
8. **REST API layer**
9. **Frontend UI**
10. **Docker environment**
11. **Local DevNet integration**
12. **MainNet-ready configuration**

Claude MUST NOT generate frontend before backend is fully defined.

---------------------------------------------------------------
10.6 SECURITY INVARIANTS SUMMARY (MUST ENFORCE)
---------------------------------------------------------------
Claude MUST enforce:

- Ed25519 signatures  
- No private-key storage  
- Single-session rule  
- Unauthorized stake rejection  
- FIFO matchmaking fairness  
- No-matchmaking-during-maintenance  
- No cross-tier pairing  
- Deterministic engine  
- Ledger idempotency  
- Decimal(10) precision  
- Race-condition-safe matchmaking  
- Audit hashing  

---------------------------------------------------------------
10.7 DOCKER & LOCAL DEV REQUIREMENTS
---------------------------------------------------------------
Claude MUST:

- Produce a docker-compose.yml that runs:
  - backend
  - frontend
  - postgres
  - optional redis
- Produce Dockerfiles for both backend & frontend
- Ensure all commands are Linux/WSL2 compatible
- Ensure backend waits for Postgres before boot

---------------------------------------------------------------
10.8 WSL2 MANDATORY REQUIREMENT (REPEAT)
---------------------------------------------------------------
Claude MUST treat the execution environment as:

```
Linux (Ubuntu 22.04 on WSL2)
```

Claude MUST NOT produce:
- PowerShell commands  
- Windows batch scripts  
- Windows-native Docker commands  

---------------------------------------------------------------
10.9 LOCAL DEVNET → MAINNET MIGRATION
---------------------------------------------------------------
Claude MUST produce:

- Local DevNet configuration  
- MainNet deployment notes  
- Environment switching mechanism  
- Ledger endpoint switching logic  

---------------------------------------------------------------
10.10 MASTER DIRECTIVE — THE FINAL RULE
---------------------------------------------------------------
Claude MUST obey:

```
IF any instruction in this document conflicts with Claude’s defaults,
THE INSTRUCTION IN THIS DOCUMENT WINS.
```

---------------------------------------------------------------
10.11 SUMMARY OF CLAUDE’S EXECUTION PROTOCOL
---------------------------------------------------------------
Claude MUST:

1. Read entire document  
2. Internalize architecture end-to-end  
3. Generate code ONLY after full understanding  
4. Follow all MUST / MUST NOT rules  
5. Produce a production-ready system runnable locally  
6. Keep full compatibility with Canton Network  
7. Produce clean, modular, well-documented TypeScript code  
8. Ensure deterministic behavior everywhere  
9. Implement security model exactly as defined  
10. Produce ready-to-run Docker environment  

===============================================================
END OF FULL SYSTEM SPECIFICATION
===============================================================

