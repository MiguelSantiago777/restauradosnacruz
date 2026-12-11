// Todo o texto do site de apresentação fica aqui, para a equipe editar sem mexer no layout.
// Trechos marcados com "REVISAR" são sugestões: ajustem com a história real da comunidade.

export const contatos = {
  instagram: 'https://www.instagram.com/restauradosnacruz/',
  instagramUser: '@restauradosnacruz',
  whatsapp: '', // ex.: 'https://wa.me/5511999999999' — se vazio, o botão aponta para o Instagram
  email: '', // ex.: 'contato@restauradosnacruz.com'
}

export const hero = {
  selo: 'Comunidade Católica',
  linhas: ['Restaurados', 'na Cruz'],
  verso: 'Já não sou eu que vivo, é Cristo que vive em mim.',
  referencia: 'Gl 2,20',
  // Fotos lado a lado no topo (ficam em public/fotos)
  fotos: ['/fotos/oracao.jpg', '/fotos/adoracao.jpg', '/fotos/louvor-roda.jpg'],
}

export const quemSomos = {
  rotulo: 'Nossa missão e carisma',
  // Título + complemento formam a frase da missão:
  // "Restauração de vidas por meio da cruz de Cristo e a experiência com o Espírito Santo, através da adoração."
  titulo: 'Restauração de vidas por meio da cruz de Cristo',
  complemento: 'e a experiência com o Espírito Santo, através da adoração.',
  // REVISAR: texto sugerido
  paragrafos: [
    'Somos a Restaurados na Cruz, uma comunidade católica de pessoas que foram alcançadas pelo amor de Cristo crucificado. Nossa missão é ver vidas restauradas por meio da cruz de Cristo: é ali que a nossa história é refeita e a vida recomeça.',
    'Essa restauração acontece na experiência com o Espírito Santo, através da adoração. Diante de Jesus Eucarístico aprendemos a ser amados, curados e enviados, para levar outros a esse mesmo encontro.',
  ],
  pilares: [
    { titulo: 'A cruz de Cristo', texto: 'Na cruz o pecado perde a última palavra. É por ela que Deus restaura vidas.' },
    { titulo: 'O Espírito Santo', texto: 'Buscamos uma experiência viva com o Espírito Santo, que renova e transforma o coração.' },
    { titulo: 'A adoração', texto: 'Aos pés de Jesus Eucarístico a restauração acontece: adorar é o centro do nosso carisma.' },
  ],
}

export const palavra = {
  // A referência aparece gigante, em duas partes, como no Colo de Deus
  livro: 'GL',
  versiculos: '2,19b-20',
  referencia: 'Gálatas 2, 19b-20',
  // Tradução da Bíblia Ave-Maria. Marcações: [[palavra]] = circulado à mão, __trecho__ = sublinhado à mão
  texto:
    'Estou pregado à __cruz de Cristo__. Eu vivo, mas já não sou eu; é [[Cristo]] que vive em mim. A minha vida presente, na carne, eu a vivo na fé no Filho de Deus, que me __amou e se entregou por mim__.',
}

export const santos = [
  {
    nome: 'Santa Elena Guerra',
    titulo: 'Apóstola do Espírito Santo',
    datas: '1835 – 1914',
    festa: '11 de abril',
    foto: '/santos/elena-guerra.jpg',
    cor: '#c2412d',
    texto:
      'Fundadora das Oblatas do Espírito Santo, em Lucca, escreveu ao Papa Leão XIII pedindo que a Igreja voltasse a invocar o Espírito Santo, o que inspirou a encíclica Divinum Illud Munus. Canonizada em 2024.',
    frase: '“Vinde, Espírito Santo!”',
  },
  {
    nome: 'São Padre Pio',
    titulo: 'de Pietrelcina',
    datas: '1887 – 1968',
    festa: '23 de setembro',
    foto: '/santos/padre-pio.jpg',
    cor: '#9a6a34',
    texto:
      'Frade capuchinho, trouxe no corpo os estigmas de Cristo e passou a vida no confessionário e no altar em San Giovanni Rotondo, reconduzindo multidões à misericórdia de Deus.',
    frase: '“Reze, espere e não se preocupe.”',
  },
  {
    nome: 'São João Paulo II',
    titulo: 'Papa da juventude',
    datas: '1920 – 2005',
    festa: '22 de outubro',
    foto: '/santos/joao-paulo-ii.jpg',
    cor: '#2c5fb3',
    texto:
      'Karol Wojtyła guiou a Igreja por 26 anos, criou as Jornadas Mundiais da Juventude e convocou o mundo a abrir as portas a Cristo sem medo. Canonizado em 2014.',
    frase: '“Não tenhais medo! Abri, escancarai as portas a Cristo!”',
  },
]

export const participe = {
  titulo: 'Venha ser restaurado com a gente',
  // REVISAR: coloquem dia, horário e local dos encontros quando quiserem divulgar
  texto:
    'Nossos encontros, retiros e missões são divulgados primeiro no Instagram. Chegue como está: a cruz é lugar de recomeço.',
}

// Faixa de fotos dos encontros (public/fotos)
export const momentos = [
  { foto: '/fotos/pregacao.jpg', legenda: 'Pregação' },
  { foto: '/fotos/musica.jpg', legenda: 'Louvor' },
  { foto: '/fotos/adoracao-ostensorio.jpg', legenda: 'Adoração' },
  { foto: '/fotos/louvor-roda.jpg', legenda: 'Fraternidade' },
]

export const fotoGrupo = '/fotos/grupo.jpg'
// foto grande entre "Nossa missão" e a Palavra fundante
export const fotoMissao = '/fotos/comunidade.jpg'
