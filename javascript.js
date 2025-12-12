// ====================================================================
// 3. CHECKOUT-LOGIK FÜR TICKETS UND SHOP
// (Logik korrigiert, um Bestätigung auch bei E-Mail-Fehler anzuzeigen)
// ====================================================================

/**
 * Verarbeitet den Checkout für Tickets.
 */
const processCheckout = async () => {
    const orderConfirmation = collectTicketOrderData();
    if (!orderConfirmation) {
         // Wenn collectTicketOrderData fehlschlägt, wurde bereits eine Meldung ausgegeben
         return;
    }

    const paymentMethod = orderConfirmation.paymentMethod;
    // Betrag als Zahl übergeben
    const totalAmount = parseFloat(orderConfirmation.totalBruttoCost.replace(' €', '').replace(',', '.')); 
    
    let paymentSuccessful = false;
    const bankSimulationMethods = ['bank_transfer', 'klarna_sofort'];

    // Führe Zahlungssimulation durch
    if (bankSimulationMethods.includes(paymentMethod)) {
        if (typeof openBankAuthModal === 'function') {
            try {
                paymentSuccessful = await openBankAuthModal(totalAmount); 
            } catch (e) {
                alert("Die Überweisung wurde abgebrochen oder ist fehlgeschlagen.");
                return;
            }
        } else {
            console.warn("banking_simulation.js oder openBankAuthModal Funktion nicht gefunden. Zahlung wird als erfolgreich simuliert.");
            paymentSuccessful = true;
        }
    } else if (['visa', 'mastercard', 'amex', 'paypal', 'apple_pay', 'invoice'].includes(paymentMethod)) {
        if (typeof processPayment === 'function') {
            paymentSuccessful = await processPayment(paymentMethod, totalAmount);
        } else {
            console.warn("payment_processing.js oder processPayment Funktion nicht gefunden. Zahlung wird als erfolgreich simuliert.");
            paymentSuccessful = true;
        }
    } else {
         paymentSuccessful = true;
    }

    if (paymentSuccessful) {
        // Zahlung erfolgreich
        localStorage.setItem('ticketOrderConfirmation', JSON.stringify(orderConfirmation));
        localStorage.removeItem('shopOrderConfirmation'); 
        
        // E-Mail Senden (asynchron, wird im Hintergrund ausgeführt)
        sendTicketConfirmationEmail(orderConfirmation); 
        
        // Unabhängig vom E-Mail-Erfolg: Zeige die Bestätigung an
        displayConfirmation(orderConfirmation); 
    } else {
        alert("Die Zahlung konnte nicht erfolgreich abgeschlossen werden. Bitte versuchen Sie es erneut oder wählen Sie eine andere Methode.");
    }
};


/**
 * Verarbeitet den Checkout für Shop-Artikel.
 */
const processShopCheckout = async () => {
    const bestellerEmail = document.getElementById('besteller_email')?.value;
    const bestellerName = document.getElementById('besteller_name')?.value;
    const paymentMethod = document.getElementById('payment_method')?.value;
    const totalAmountText = document.getElementById('summary-total-cost')?.textContent;
    
    if (!bestellerEmail || !bestellerName || !paymentMethod || !totalAmountText) {
        alert('Bitte füllen Sie alle Kontakt- und Zahlungsfelder aus.');
        return;
    }
    
    // Betrag als Zahl übergeben
    const totalAmount = parseFloat(totalAmountText.replace(' €', '').replace(',', '.')); 
    
    const shopCartData = localStorage.getItem('shopCart');
    const cart = shopCartData ? JSON.parse(shopCartData) : [];
    
    if (cart.length === 0) {
        alert("Ihr Warenkorb ist leer!");
        return;
    }

    // 1. Validierung Kartendetails (Logik bleibt gleich)
    const cardMethods = ['visa', 'mastercard', 'amex'];
    if (cardMethods.includes(paymentMethod)) {
        const cardNumber = document.getElementById('card_number')?.value;
        const cardExpiry = document.getElementById('card_expiry')?.value;
        const cardCvc = document.getElementById('card_cvc')?.value;
        
        if (!cardNumber || !cardExpiry || !cardCvc) {
            alert('Bitte geben Sie alle Kreditkartendetails an (Nummer, Gültigkeit, CVC).'); 
            return;
        }
    }

    let paymentSuccessful = false;
    const bankSimulationMethods = ['bank_transfer', 'klarna_sofort'];

    // 2. Zahlungssimulation
    if (bankSimulationMethods.includes(paymentMethod)) {
        if (typeof openBankAuthModal === 'function') {
            try {
                paymentSuccessful = await openBankAuthModal(totalAmount); 
            } catch (e) {
                alert("Die Überweisung wurde abgebrochen oder ist fehlgeschlagen."); return;
            }
        } else {
            console.warn("banking_simulation.js oder openBankAuthModal Funktion nicht gefunden. Zahlung wird als erfolgreich simuliert.");
            paymentSuccessful = true;
        }
    } else if (['visa', 'mastercard', 'amex', 'paypal', 'apple_pay', 'invoice'].includes(paymentMethod)) {
        if (typeof processPayment === 'function') {
            paymentSuccessful = await processPayment(paymentMethod, totalAmount);
        } else {
            console.warn("payment_processing.js oder processPayment Funktion nicht gefunden. Zahlung wird als erfolgreich simuliert.");
            paymentSuccessful = true;
        }
    } else {
         paymentSuccessful = true;
    }

    if (paymentSuccessful) {
        // 3. Bestellung abschließen
        const orderId = generateValidationCode().substring(0, 10).replace(/-/g, '');
        const shopOrderConfirmation = {
            totalBruttoCost: totalAmountText, paymentMethod: paymentMethod, bestellerEmail: bestellerEmail,
            bestellerName: bestellerName, timestamp: new Date().toLocaleString('de-DE'),
            isShopOrder: true, items: cart, order_id: orderId,
        };
        
        localStorage.setItem('shopOrderConfirmation', JSON.stringify(shopOrderConfirmation));
        localStorage.removeItem('ticketOrderConfirmation'); 
        localStorage.removeItem('shopCart'); 

        // E-Mail Senden (asynchron, wird im Hintergrund ausgeführt)
        sendShopConfirmationEmail(shopOrderConfirmation);
        
        // Unabhängig vom E-Mail-Erfolg: Zeige die Bestätigung an
        displayConfirmation(shopOrderConfirmation);
    } else {
        alert("Die Zahlung konnte nicht erfolgreich abgeschlossen werden. Bitte versuchen Sie es erneut.");
    }
};


// ====================================================================
// 4. EMAILJS LOGIK (MIT IHREN EINGETRAGENEN SCHLÜSSELN)
// ====================================================================

// HIER SIND DIE WICHTIGEN SCHLÜSSEL
const PUBLIC_KEY = 'tZUUeoq0H0E79XTk4'; // <--- KORRIGIERT
const SERVICE_ID = 'service_pevf6xj'; 
const TEMPLATE_ID_TICKET = 'template_oziwwje'; 
const TEMPLATE_ID_SHOP = 'template_dibdvnf'; // <--- KORRIGIERT

const sendTicketConfirmationEmail = (orderData) => {
    // Stellen Sie sicher, dass EmailJS geladen ist und initialisieren Sie
    if (typeof emailjs === 'undefined') { console.error('EmailJS SDK nicht geladen. Bestätigungs-E-Mail nicht gesendet.'); return; }
    emailjs.init(PUBLIC_KEY); // Initialisierung

    const ticketDetailsHtml = orderData.tickets.map(ticket => `
        <li><strong>${ticket.type} Ticket</strong> für ${ticket.firstName} ${ticket.lastName}
            (Validierungs-Code: ${ticket.validationCode})
        </li>
    `).join('');

    const templateParams = {
        order_id: orderData.tickets[0].validationCode.substring(0, 10).replace(/-/g, ''),
        order_timestamp: orderData.timestamp, total_amount: orderData.totalBruttoCost,
        payment_method: orderData.paymentMethod.toUpperCase().replace('_', ' '),
        besteller_email: orderData.bestellerEmail, besteller_name: orderData.bestellerName,
        ticket_details_html: `<div style="padding: 5px 15px; background-color: #ffffff; border: 1px dashed #ddd;"><ul>${ticketDetailsHtml}</ul></div>`,
    };
    
    emailjs.send(SERVICE_ID, TEMPLATE_ID_TICKET, templateParams)
        .then((response) => {
           console.log('Ticket-E-Mail erfolgreich gesendet!', response.status);
        }, (err) => {
           console.error('FEHLER beim Ticket-E-Mail-Versand:', err);
        });
};

const sendShopConfirmationEmail = (orderData) => {
    
    // Stellen Sie sicher, dass EmailJS geladen ist und initialisieren Sie
    if (typeof emailjs === 'undefined') { console.error('EmailJS SDK nicht geladen. Bestätigungs-E-Mail nicht gesendet.'); return; }
    emailjs.init(PUBLIC_KEY); // Initialisierung
    
    const itemDetailsHtml = orderData.items.map(item => `
        <li>${item.quantity}x <strong>${item.name}</strong> (Artikelnummer: ${item.id})</li>
    `).join('');

    const templateParams = {
        order_id: orderData.order_id, order_timestamp: orderData.timestamp,
        total_amount: orderData.totalBruttoCost, payment_method: orderData.paymentMethod.toUpperCase().replace('_', ' '),
        besteller_email: orderData.bestellerEmail, besteller_name: orderData.bestellerName,
        item_details_html: `<div style="padding: 5px 15px; background-color: #ffffff; border: 1px dashed #ddd;"><ul>${itemDetailsHtml}</ul></div>`,
    };

    emailjs.send(SERVICE_ID, TEMPLATE_ID_SHOP, templateParams)
        .then((response) => {
           console.log('Shop-E-Mail erfolgreich gesendet!', response.status);
        }, (err) => {
           console.error('FEHLER beim Shop-E-Mail-Versand:', err);
        });
};


// ====================================================================
// 5. ANZEIGE DER BESTÄTIGUNG
// ====================================================================

    /**
     * Zeigt das Bestätigungs-Modul mit den finalen Daten an (Tickets ODER Shop).
     */
    const displayConfirmation = (orderData) => {
        const ticketListContainer = document.getElementById('final-ticket-list');
        ticketListContainer.innerHTML = '';
        const confirmationModule = document.getElementById('confirmation-module');
        const bookingForm = document.getElementById('ticket-booking-form');

        if (bookingForm) bookingForm.style.display = 'none';
        if (confirmationModule) confirmationModule.style.display = 'block';
        
        const isShopOrder = orderData.isShopOrder === true;
        const securityNote = confirmationModule.querySelector('.security-note');
        const pdfButton = document.getElementById('pdf-save-btn');

        // 1. Überschrift und Text anpassen
        confirmationModule.querySelector('h4').textContent = isShopOrder 
            ? `🎉 Bestellbestätigung Shop #${orderData.order_id}`
            : '🎉 Bestellbestätigung & Deine Tickets';
        
        confirmationModule.querySelector('p').textContent = isShopOrder
            ? `Vielen Dank für deine Shop-Bestellung! Deine Bestellnummer ist #${orderData.order_id}. Eine Bestätigung wurde an ${orderData.bestellerEmail} gesendet.`
            : `Vielen Dank für deine Buchung! Deine Tickets und Buchungsdaten: Eine Bestätigung wurde an ${orderData.bestellerEmail} gesendet.`;

        // 2. Inhalte rendern
        if (isShopOrder) {
            // SHOP ARTIKEL RENDERN
            orderData.items.forEach((item, index) => {
                ticketListContainer.innerHTML += `
                    <div class="confirmation-ticket">
                        <div class="qr-code-placeholder" style="background-color: #008cba; color: white;">📦</div>
                        <div class="ticket-info">
                            <p class="ticket-type">Shop Artikel</p>
                            <p><strong>Name:</strong> ${item.name}</p>
                            <p><strong>Menge:</strong> ${item.quantity}x</p>
                            <p><strong>Preis/Stück (Netto):</strong> ${parseFloat(item.price).toFixed(2)} €</p>
                            <p><strong>Bestell-ID:</strong> #${orderData.order_id}</p>
                        </div>
                    </div>
                `;
            });
            
            // Sicherheits-Hinweis und PDF-Button für Shop ausblenden
            if (securityNote) securityNote.style.display = 'none';
            if (pdfButton) pdfButton.style.display = 'none';
            
        } else {
            // TICKET ARTIKEL RENDERN
            
            if (securityNote) securityNote.style.display = 'block';
            if (pdfButton) pdfButton.style.display = 'inline-block';

            const ticketPrice = TICKET_PRICES[orderData.tickets[0].type] || 0;

            orderData.tickets.forEach((ticket, index) => {
                const isEvening = ticket.type === 'Evening';
                const personalizationStatus = isEvening 
                    ? 'Nicht personalisiert (Abendkasse)' 
                    : `**Personalisiert auf:** ${ticket.firstName} ${ticket.lastName}`;
                
                const transferableStatus = ticket.transferable 
                    ? '✅ Übertragbar'
                    : '❌ Nicht übertragbar';
                
                ticketListContainer.innerHTML += `
                    <div class="confirmation-ticket">
                        <div id="qr-code-placeholder-${index}" class="qr-code-placeholder"></div>
                        <div class="ticket-info">
                            <p class="ticket-type">${ticket.type} Ticket</p>
                            <p><strong>Status:</strong> ${transferableStatus}</p>
                            <p><strong>Buchung:</strong> ${personalizationStatus}</p>
                            <p><strong>Validierungs-Nr.:</strong> ${ticket.validationCode}</p>
                            <p><strong>Preis (Netto):</strong> ${ticketPrice.toFixed(2)} €</p>
                        </div>
                    </div>
                `;
            });
            
            // QR Code Generierung (muss nach DOM-Rendering passieren)
            if (typeof QRCode !== 'undefined') {
                orderData.tickets.forEach((ticket, index) => {
                    const qrData = `WLF25-Ticket|Code:${ticket.validationCode}|Name:${ticket.firstName} ${ticket.lastName}|Typ:${ticket.type}`;
                    new QRCode(document.getElementById(`qr-code-placeholder-${index}`), {
                        text: qrData, width: 100, height: 100, colorDark: "#000000",
                        colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.H
                    });
                });
            }
        }
        
        window.scrollTo(0, 0);
    };


    /**
     * Setzt die Bestellung zurück und zeigt das Buchungsformular an.
     */
    const startNewBooking = () => {
        if (confirm("Möchten Sie wirklich eine neue Buchung starten? Die aktuelle Bestellbestätigung wird gelöscht.")) {
            localStorage.removeItem('ticketOrderConfirmation');
            localStorage.removeItem('shopOrderConfirmation');
            localStorage.removeItem('shopCart');
            localStorage.removeItem('travelBookingData'); // Auch Reise-Extras löschen
            location.reload(); 
        }
    };


    /**
     * Erzeugt eine PDF der Bestellbestätigung (NUR für Tickets relevant).
     */
    const generateTicketPDF = (event) => {
        event.preventDefault();
        
        const confirmationElement = document.getElementById('confirmation-module');
        
        if (typeof html2canvas === 'undefined' || typeof jspdf === 'undefined' || typeof jspdf.jsPDF === 'undefined') {
            alert('Fehler: Die notwendigen PDF-Bibliotheken wurden nicht geladen. Bitte prüfen Sie die Script-Links am Ende der Seite.');
            return;
        }
        
        const storedOrderData = localStorage.getItem('ticketOrderConfirmation');
        const orderData = storedOrderData ? JSON.parse(storedOrderData) : null;
        
        if (!orderData || orderData.isShopOrder) {
             alert('Es ist keine Ticket-Bestellung zum Speichern vorhanden.');
             return;
        }
        
        // Temporäre Styling-Anpassungen für bessere PDF-Lesbarkeit (Neon-Farben auf Schwarz setzen)
        const originalBg = confirmationElement.style.backgroundColor;
        const originalBoxShadow = confirmationElement.style.boxShadow;
        const originalColor = confirmationElement.style.color;

        confirmationElement.style.backgroundColor = 'white'; 
        confirmationElement.style.boxShadow = 'none';
        confirmationElement.style.color = 'black'; 
        
        confirmationElement.querySelectorAll('p, h4, h5, strong, span').forEach(el => {
            // Farben von Neon auf Schwarz setzen, damit es in der PDF sichtbar ist
            const colorStyle = window.getComputedStyle(el).color;
            if (colorStyle && (colorStyle.includes('0, 255, 255') || colorStyle.includes('255, 16, 240') || colorStyle.includes('255, 255, 0') || colorStyle.includes('0, 255, 0'))) {
                el.style.color = 'black'; 
            }
        });


        // Führe die Konvertierung durch
        html2canvas(confirmationElement, {
            scale: 2, 
            allowTaint: true,
            useCORS: true,
            backgroundColor: '#ffffff', 
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/jpeg', 1.0); 
            const pdf = new jspdf.jsPDF('p', 'mm', 'a4'); 

            const imgProps = pdf.getImageProperties(imgData);
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            
            // Setze die Original-Stile zurück
            confirmationElement.style.backgroundColor = originalBg;
            confirmationElement.style.boxShadow = originalBoxShadow;
            confirmationElement.style.color = originalColor; 
            
            confirmationElement.querySelectorAll('p, h4, h5, strong, span').forEach(el => {
                 // Setze die Inline-Styles zurück, damit die CSS-Styles greifen
                 el.style.color = ''; 
            });

            // Speichern der PDF
            const filename = `WLF25_Ticketbuchung_${orderData.tickets.length}_Tickets.pdf`;
            pdf.save(filename);
            
            alert('PDF-Dokument wurde erfolgreich erstellt und gespeichert!');

        }).catch(error => {
            console.error('Fehler bei der PDF-Generierung:', error);
            // Stelle die Stile auch bei Fehler wieder her
            confirmationElement.style.backgroundColor = originalBg;
            confirmationElement.style.boxShadow = originalBoxShadow;
            confirmationElement.style.color = originalColor;
            alert('Fehler beim Erstellen der PDF. Details in der Konsole.');
        });
    };


    document.addEventListener('DOMContentLoaded', initializePage);
</script>

</body>
</html>