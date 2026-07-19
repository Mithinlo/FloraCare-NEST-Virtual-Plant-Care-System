/**
 * payment.js — Payment verification page logic.
 * Complies with strict CSP policies.
 */
(function() {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        // Extract order_id from URL
        const urlParams = new URLSearchParams(window.location.search);
        const orderId = urlParams.get('order');
        const orderIdInput = document.getElementById('orderId');

        if (orderId && orderIdInput) {
            orderIdInput.value = orderId;
            await loadPaymentDetails(orderId);
        } else if (window.AppCore && window.AppCore.ui) {
            window.AppCore.ui.showNotification('No Order ID found.', 'error');
        }

        async function loadPaymentDetails(id) {
            try {
                let details;
                if (window.AppCore && window.AppCore.httpClient) {
                    const res = await window.AppCore.httpClient.get(`/api/payments/details?order=${encodeURIComponent(id)}`, false);
                    if (res.success) {
                        details = res.data;
                    } else {
                        throw new Error(res.error || 'Failed to fetch payment details');
                    }
                } else {
                    const res = await fetch(`/api/payments/details?order=${encodeURIComponent(id)}`);
                    const data = await res.json();
                    if (data.success) {
                        details = data.data;
                    } else {
                        throw new Error(data.error || 'Failed to fetch payment details');
                    }
                }

                if (details) {
                    document.getElementById('payAmount').textContent = details.amount.toFixed(2);
                    document.getElementById('payOwnerName').textContent = details.owner_name;
                    document.getElementById('payUPI').textContent = details.upi_id || 'Not Configured';

                    // QR Code rendering: use custom uploaded one, or generate dynamic fallback via API
                    const payQRImg = document.getElementById('payQR');
                    if (details.qr_code_url) {
                        payQRImg.src = details.qr_code_url;
                    } else if (details.upi_id) {
                        payQRImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent('upi://pay?pa=' + details.upi_id + '&pn=' + details.owner_name + '&am=' + details.amount)}`;
                    } else {
                        payQRImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent('upi://pay?pa=virtualplantcare@upi&pn=' + details.owner_name + '&am=' + details.amount)}`;
                    }

                    // Render phone payments
                    const phonesContainer = document.getElementById('payPhones');
                    let phonesHtml = '';
                    if (details.phonepe_num) {
                        phonesHtml += `<p style="margin: 2px 0;"><i class="fab fa-mobile-alt" style="color:#5f259f; width:16px;"></i> PhonePe: <strong>${details.phonepe_num}</strong></p>`;
                    }
                    if (details.gpay_num) {
                        phonesHtml += `<p style="margin: 2px 0;"><i class="fab fa-google-pay" style="color:#4285F4; width:16px; font-weight:bold;"></i> Google Pay: <strong>${details.gpay_num}</strong></p>`;
                    }
                    if (details.paytm_num) {
                        phonesHtml += `<p style="margin: 2px 0;"><i class="fas fa-wallet" style="color:#00baf2; width:16px;"></i> Paytm: <strong>${details.paytm_num}</strong></p>`;
                    }
                    
                    if (phonesHtml) {
                        phonesContainer.innerHTML = `<span style="font-weight: 600; display:block; margin-bottom: 6px;">Supported UPI Apps:</span>` + phonesHtml;
                    } else {
                        phonesContainer.innerHTML = `<span style="color:var(--gray-400);">Supported: PhonePe, Google Pay, Paytm, BHIM</span>`;
                    }
                }
            } catch (err) {
                console.error('loadPaymentDetails error:', err);
                if (window.AppCore && window.AppCore.ui) {
                    window.AppCore.ui.showNotification(err.message, 'error');
                } else {
                    alert(err.message);
                }
            }
        }

        const form = document.getElementById('paymentForm');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = document.getElementById('submitBtn');
                const fileInput = document.getElementById('screenshot');
                
                if (!fileInput || !fileInput.files.length) {
                    if (window.AppCore && window.AppCore.ui) {
                        window.AppCore.ui.showNotification('Please select a screenshot.', 'error');
                    } else {
                        alert('Please select a screenshot.');
                    }
                    return;
                }

                const formData = new FormData(form);
                
                if (btn) {
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
                }
                
                try {
                    // Fetch the CSRF token
                    let csrfToken = '';
                    if (window.AppCore && window.AppCore.httpClient) {
                        const csrfRes = await window.AppCore.httpClient.get('/api/csrf-token');
                        csrfToken = csrfRes.data?.csrf_token || '';
                    } else {
                        const csrfRes = await fetch('/api/csrf-token');
                        const csrfData = await csrfRes.json();
                        csrfToken = csrfData?.data?.csrf_token || '';
                    }
                    
                    const response = await fetch('/api/payments/upload-screenshot', {
                        method: 'POST',
                        headers: { 'X-CSRF-Token': csrfToken },
                        body: formData
                    });
                    
                    const result = await response.json();
                    
                    if (result.success) {
                        if (window.AppCore && window.AppCore.ui) {
                            window.AppCore.ui.showNotification('Payment screenshot uploaded! Waiting for verification.', 'success');
                        } else {
                            alert('Payment screenshot uploaded! Waiting for verification.');
                        }
                        setTimeout(() => {
                            window.location.href = '/customer/dashboard';
                        }, 2000);
                    } else {
                        throw new Error(result.error || 'Upload failed');
                    }
                } catch (err) {
                    if (window.AppCore && window.AppCore.ui) {
                        window.AppCore.ui.showNotification(err.message, 'error');
                    } else {
                        alert(err.message);
                    }
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = 'Submit Verification';
                    }
                }
            });
        }
    });
})();
