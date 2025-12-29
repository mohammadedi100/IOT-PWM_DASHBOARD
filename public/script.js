const base = ''; // Kosong jika dijalankan dari http://localhost:3000
const el = {
    led1State: document.getElementById('led1State'),
    led2State: document.getElementById('led2State'),
    led1On: document.getElementById('led1On'),
    led1Off: document.getElementById('led1Off'),
    led2On: document.getElementById('led2On'),
    led2Off: document.getElementById('led2Off'),
    last: document.getElementById('last')
};

let sensorChart; 

// --- 1. Logika Kontrol LED (Web Control) ---

// Fungsi untuk mengirim perintah kontrol LED ke server
async function setLed(led, value) {
    try {
        const body = {};
        if (led === 'led1') body.led1 = value;
        if (led === 'led2') body.led2 = value;
        
        const res = await fetch(base + '/api/led/set', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const json = await res.json();
        updateUI(json.ledState); 
    } catch (err) {
        console.error('Error setting LED:', err);
    }
}

// Polling status LED dari server (untuk sinkronisasi)
async function fetchStatus() {
    try {
        const res = await fetch(base + '/api/led/status');
        if (!res.ok) throw new Error('Network response not ok');
        const json = await res.json();
        updateUI(json);
        el.last.textContent = 'Terakhir sinkron: ' + new Date().toLocaleTimeString();
    } catch (err) {
        el.last.textContent = 'Gagal terhubung: ' + err.message;
    }
}

function updateUI(state) {
    el.led1State.textContent = state.led1 ? 'ON' : 'OFF';
    el.led2State.textContent = state.led2 ? 'ON' : 'OFF';
    el.led1State.style.color = state.led1 ? '#28a745' : '#dc3545';
    el.led2State.style.color = state.led2 ? '#28a745' : '#dc3545';
}

// Event Listeners
el.led1On.onclick  = () => setLed('led1', true);
el.led1Off.onclick = () => setLed('led1', false);
el.led2On.onclick  = () => setLed('led2', true);
el.led2Off.onclick = () => setLed('led2', false);

// Polling LED otomatis setiap 2 detik
fetchStatus();
setInterval(fetchStatus, 2000); 

// --- 2. Logika Charting (PWM) ---

async function fetchHistoryAndDrawChart() {
    try {
        const res = await fetch(base + '/api/history');
        if (!res.ok) throw new Error('Failed to fetch history data');
        const historyData = await res.json();

        const labels = historyData.map(d => new Date(d.timestamp).toLocaleTimeString());
        const pwm_values = historyData.map(d => d.pwm_value);

        const ctx = document.getElementById('sensorChart').getContext('2d');

        if (sensorChart) {
            // Perbarui data jika chart sudah ada
            sensorChart.data.labels = labels;
            sensorChart.data.datasets[0].data = pwm_values;
            sensorChart.update();
        } else {
            // Buat chart baru
            sensorChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Nilai PWM (0-255)', 
                        data: pwm_values,
                        borderColor: 'rgb(255, 99, 132)',
                        tension: 0.3, fill: false
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false, animation: false,
                    scales: {
                        x: { title: { display: true, text: 'Waktu' } },
                        y: { title: { display: true, text: 'Nilai PWM' } }
                    }
                }
            });
        }
    } catch (err) {
        console.error('Error drawing chart:', err);
    }
}

// Polling Chart otomatis setiap 5 detik
fetchHistoryAndDrawChart();
setInterval(fetchHistoryAndDrawChart, 5000); 

