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


// ===== LOCAIS COM CATEGORIA =====

const locais = [
    { nome: "Restaurante Exemplo", cidade: "Aveiro", lat: 40.6405, lng: -8.6538, categoria: "alimentacao", desconto: "10% de desconto", publico: "Estudantes" },
    { nome: "Loja de Informática", cidade: "Aveiro", lat: 40.6430, lng: -8.6500, categoria: "tecnologia", desconto: "15% de desconto", publico: "Titulares do Cartão Jovem" },
    { nome: "Museu Exemplo", cidade: "Aveiro", lat: 40.6380, lng: -8.6570, categoria: "cultura", desconto: "Entrada gratuita aos domingos", publico: "Todas as pessoas" }
];
const nomesCategorias = {
    alimentacao: 'Alimentação', tecnologia: 'Tecnologia', cultura: 'Cultura',
    saude: 'Saúde', lazer: 'Lazer', transportes: 'Transportes', moda: 'Moda'
};
const listaDescontos = document.getElementById('lista-descontos');

const campoPesquisa = document.getElementById('termo-pesquisa');
let categoriaAtiva = 'todos';

function normalizar(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const marcadores = locais.map(local => ({
    local,
    marker: L.marker([local.lat, local.lng]).bindPopup(`<b>${local.nome}</b><br>${local.desconto}<br>Disponível para: ${local.publico}`)
}));

function atualizarResultados() {
    const termo = normalizar(campoPesquisa.value);
    const resultados = locais.filter(local => {
        const correspondeCategoria = categoriaAtiva === 'todos' || local.categoria === categoriaAtiva;
        const correspondePesquisa = !termo || normalizar(`${local.nome} ${local.cidade}`).includes(termo);
        return correspondeCategoria && correspondePesquisa;
    });

    listaDescontos.replaceChildren();
    resultados.forEach(local => {
        const cartao = document.createElement('article');
        cartao.className = 'desconto-cartao';
        const categoria = document.createElement('div');
        categoria.className = 'desconto-categoria';
        categoria.textContent = nomesCategorias[local.categoria] || local.categoria;
        const loja = document.createElement('h3');
        loja.textContent = local.nome;
        const cidade = document.createElement('p');
        cidade.className = 'desconto-cidade';
        cidade.textContent = local.cidade;
        const oferta = document.createElement('p');
        oferta.className = 'desconto-valor';
        oferta.textContent = local.desconto;
        const aplicavel = document.createElement('p');
        aplicavel.className = 'desconto-publico';
        const rotulo = document.createElement('span');
        rotulo.textContent = 'Disponível para';
        const publico = document.createElement('strong');
        publico.textContent = local.publico;
        aplicavel.append(rotulo, publico);
        cartao.append(categoria, loja, cidade, oferta, aplicavel);
        listaDescontos.appendChild(cartao);
    });
    const locaisVisiveis = new Set(resultados);
    marcadores.forEach(({ local, marker }) => {
        if (locaisVisiveis.has(local)) marker.addTo(map);
        else map.removeLayer(marker);
    });

    if (termo && resultados.length) {
        const pesquisaCidade = termo.length >= 3 && resultados.some(local => normalizar(local.cidade).includes(termo));
        if (pesquisaCidade) {
            const centro = [
                resultados.reduce((soma, local) => soma + local.lat, 0) / resultados.length,
                resultados.reduce((soma, local) => soma + local.lng, 0) / resultados.length
            ];
            map.setView(centro, 12);
        } else if (resultados.length === 1) {
            map.setView([resultados[0].lat, resultados[0].lng], 15);
            marcadores.find(item => item.local === resultados[0]).marker.openPopup();
        }
    }
}

function filtrarCategoria(categoria) {
    categoriaAtiva = categoria;
    atualizarResultados();
}

filtrarCategoria('todos');

document.querySelectorAll('.categorias a').forEach(link => {
    link.addEventListener('click', function (evento) {
        evento.preventDefault();
        document.querySelector('.categorias a.ativa')?.classList.remove('ativa');
        this.classList.add('ativa');
        filtrarCategoria(this.dataset.categoria);
    });
});

document.getElementById('pesquisa-descontos').addEventListener('submit', evento => evento.preventDefault());
campoPesquisa.addEventListener('input', atualizarResultados);





