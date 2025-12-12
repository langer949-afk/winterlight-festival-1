/**
 * banking_simulation.js
 * Dieses Skript bildet einen realistischeren, mehrstufigen Bank-Login- und TAN-Authentifizierungsprozess ab
 * für die Zahlungsart 'Klarna Sofortüberweisung'.
 */

// Globale Variablen für den Prozess-Status
let resolvePaymentPromise = null;
let simulatedAmount = 0;
const SIMULATED_PIN = '12345'; // PIN
const SIMULATED_TAN = '1337'; // TAN

/**
 * Öffnet das Bank-Authentifizierungs-Modal und startet den Prozess.
 * @param {number} amount - Der zu überweisende Betrag.
 * @returns {Promise<boolean>} - Löst mit true auf, wenn die Zahlung erfolgreich war.
 */
const openBankAuthModal = (amount) => {
    // Sicherstellen, dass der Betrag eine Zahl ist
    simulatedAmount = parseFloat(amount);
    
    const overlay = document.getElementById('bank-auth-overlay');
    if (!overlay) {
        console.error("Bank-Auth-Overlay-Element nicht gefunden.");
        return Promise.resolve(false);
    }

    // Modal-Inhalt erstellen (Startet direkt mit dem Login-Schritt)
    overlay.innerHTML = `
        <div class="bank-auth-modal">
            <div class="bank-header">
                <h3>Zahlungsfreigabe über Klarna Sofort</h3>
                <p>Verbindung zu Ihrer Bank wird hergestellt...</p>
            </div>
            <div class="bank-content" id="bank-step-1">
                <h4>1. Bank-Login</h4>
                <div class="bank-info">
                    Bitte melden Sie sich mit Ihren Online-Banking-Zugangsdaten an.
                </div>
                <label for="bank-account">Kontonummer / Anmeldename:</label>
                <input type="text" id="bank-account" placeholder="Ihr Online-Banking-Name" value="MaxMustermann" required>
                
                <label for="bank-pin">PIN (5 Ziffern):</label>
                <input type="password" id="bank-pin" placeholder="Ihre PIN" maxlength="5" required>

                <button class="bank-button" onclick="processBankLogin()">Weiter zur TAN-Freigabe</button>
                <button class="bank-button bank-button-cancel" onclick="closeBankAuthModal(false)">Abbrechen</button>
            </div>

            <div class="bank-content" id="bank-step-2" style="display:none;">
                <h4>2. Transaktion freigeben</h4>
                <div class="bank-transaction-details">
                    Überweisung an: **WINTERLIGHT FESTIVAL GmbH**<br>
                    Betrag: <span id="bank-amount-display">0,00 €</span>
                </div>
                <div class="bank-tan-info">
                    Bitte geben Sie die Ihnen zugesandte TAN (z.B. per SMS oder App) ein, um die Zahlung zu bestätigen.
                </div>
                <label for="bank-tan">TAN eingeben:</label>
                <input type="text" id="bank-tan" placeholder="Ihre TAN" maxlength="4" required>

                <button class="bank-button" onclick="processBankTAN()">Überweisung bestätigen</button>
                <button class="bank-button bank-button-cancel" onclick="closeBankAuthModal(false)">Abbrechen</button>
            </div>
        </div>
    `;

    overlay.style.display = 'flex'; // Stellt sicher, dass das Overlay sichtbar ist

    return new Promise(resolve => {
        resolvePaymentPromise = resolve;
    });
};

/**
 * Simuliert den Bank-Login und schaltet zu Schritt 2.
 */
const processBankLogin = () => {
    const account = document.getElementById('bank-account').value;
    const pin = document.getElementById('bank-pin').value;

    if (account && pin === SIMULATED_PIN) {
        // Login erfolgreich, schalte zu Schritt 2
        document.getElementById('bank-step-1').style.display = 'none';
        document.getElementById('bank-step-2').style.display = 'block';
        
        // Aktualisiere die Betragsanzeige in Schritt 2
        document.getElementById('bank-amount-display').textContent = simulatedAmount.toFixed(2).replace('.', ',') + ' €';
        
    } else {
        alert(`Fehler: Bitte geben Sie die Kontonummer/den Anmeldenamen und die korrekte 5-stellige PIN ein.`);
    }
};

/**
 * Simuliert die TAN-Authentifizierung.
 */
const processBankTAN = () => {
    const tan = document.getElementById('bank-tan').value;
    
    if (tan === SIMULATED_TAN) {
        // Erfolgreich
        closeBankAuthModal(true); 
    } else {
        alert(`Ungültige TAN. Bitte geben Sie die korrekte TAN ein.`);
    }
};

/**
 * Schließt das Modal und löst das Promise auf.
 * @param {boolean} success - Ob die Zahlung erfolgreich war.
 */
const closeBankAuthModal = (success) => {
    const overlay = document.getElementById('bank-auth-overlay');
    if (overlay) {
        overlay.style.display = 'none';
    }

    if (resolvePaymentPromise) {
        resolvePaymentPromise(success);
        resolvePaymentPromise = null;
    }
};
// Ende banking_simulation.js