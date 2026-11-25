// ===== MAPA LIMITADO A PORTUGAL =====

// Limites aproximados de Portugal Continental (sudoeste, nordeste)
const limitesPortugal = L.latLngBounds(
    [36.8, -9.6],   // canto sudoeste
    [42.2, -6.1]    // canto nordeste
);

const map = L.map('map', {
    maxBounds: limitesPortugal,        // impede de arrastar para fora
    maxBoundsViscosity: 1.0,           // 1.0 = "parede" firme, 0 = elástico
    minZoom: 7                         // impede de afastar demasiado
}).setView([39.5, -8.0], 7);           // centro de Portugal, zoom 7

// Camada de mapa do OpenStreetMap
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);


// ===== MARCADOR DE EXEMPLO =====

L.marker([40.6405, -8.6538])
    .addTo(map)
    .bindPopup('<b>Exemplo</b><br>Desconto de 10% para estudantes.')
    .openPopup();


// ===== LOCALIZAÇÃO DO UTILIZADOR EM TEMPO REAL =====

let marcadorUtilizador = null;
let circuloPrecisao = null;

function atualizarPosicao(pos) {
    const latlng = [pos.coords.latitude, pos.coords.longitude];
    const raio = pos.coords.accuracy;

    if (marcadorUtilizador) {
        // Já existe: só atualiza a posição
        marcadorUtilizador.setLatLng(latlng);
        circuloPrecisao.setLatLng(latlng).setRadius(raio);
    } else {
        // Primeira vez: cria o marcador e o círculo de precisão
        marcadorUtilizador = L.marker(latlng).addTo(map).bindPopup('Estás aqui');
        circuloPrecisao = L.circle(latlng, { radius: raio }).addTo(map);
    }
}

function erroLocalizacao(err) {
    // 1 = sem permissão, 2 = posição indisponível, 3 = timeout
    console.warn('Erro de localização (' + err.code + '): ' + err.message);
}

if ('geolocation' in navigator) {
    // 1) Posição rápida e aproximada
    navigator.geolocation.getCurrentPosition(
        function (pos) {
            atualizarPosicao(pos);
            marcadorUtilizador.openPopup();

            // 2) Depois, seguimento em tempo real
            navigator.geolocation.watchPosition(atualizarPosicao, erroLocalizacao, {
                enableHighAccuracy: false,
                timeout: 60000,
                maximumAge: 30000
            });
        },
        erroLocalizacao,
        { enableHighAccuracy: false, timeout: 30000, maximumAge: 60000 }
    );
} else {
    console.warn('Este browser não suporta geolocalização.');
}