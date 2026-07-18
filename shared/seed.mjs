export const categories = [
  { id: 'camisetas', name: 'Camisetas', active: true, order: 1 },
  { id: 'calcas', name: 'Calças & bermudas', active: true, order: 2 },
  { id: 'calcados', name: 'Calçados', active: true, order: 3 },
  { id: 'acessorios', name: 'Acessórios', active: true, order: 4 },
];

const rawProducts = [
  ['p01','ICANT Bloom Tee','camisetas',159,189,15,'/products/icant-bloom-tee.svg','Camiseta preta premium com arte floral ICANT.','DESTAQUE','Preto','P,M,G,GG'],
  ['p02','ICANT Logo Tee','camisetas',139,169,12,'/products/icant-logo-tee.svg','Camiseta preta clean com logo frontal.','NOVO','Preto','P,M,G,GG'],
  ['p03','ICANT Basic White','camisetas',129.9,149.9,20,'/products/icant-basic-white.svg','Camiseta branca minimalista em algodão.','','Branco','P,M,G,GG'],
  ['p04','ICANT Mesh Shorts','calcas',139.9,169.9,9,'/products/icant-mesh-shorts.svg','Short preto esportivo com detalhe IC.','ÚLTIMAS','Preto','P,M,G,GG'],
  ['p05','ICANT Cargo Pants','calcas',249.9,299.9,11,'/products/icant-cargo-pants.svg','Calça cargo preta com bolsos laterais.','MAIS VENDIDO','Preto','38,40,42,44'],
  ['p06','ICANT Skate V2','calcados',369.9,419.9,7,'/products/icant-skate-v2.svg','Tênis skate preto com sola clara.','DROP','Preto/Branco','38,39,40,41,42,43'],
  ['p07','ICANT Oversized Tee','camisetas',149.9,179.9,18,'/products/icant-oversized-tee.svg','Camiseta oversized preta com marca discreta.','','Preto','P,M,G,GG'],
  ['p08','ICANT Raglan Tee','camisetas',199.9,229.9,8,'/products/icant-raglan-tee.svg','Raglan preto e cinza com logo clean.','','Preto/Cinza','P,M,G,GG'],
  ['p09','ICANT Longsleeve','camisetas',179.9,209.9,10,'/products/icant-longsleeve.svg','Longsleeve preta com detalhes nas mangas.','NOVO','Preto','P,M,G,GG'],
  ['p10','ICANT Track Pants','calcas',219.9,259.9,14,'/products/icant-track-pants.svg','Calça track preta minimalista.','','Preto','P,M,G,GG'],
  ['p11','ICANT Parachute Pants','calcas',329.9,379.9,6,'/products/icant-parachute-pants.svg','Calça parachute preta com volume streetwear.','ÚLTIMAS','Preto','38,40,42,44'],
  ['p12','ICANT Baggy Jeans','calcas',259.9,309.9,6,'/products/icant-baggy-jeans.svg','Jeans baggy de lavagem escura.','','Azul escuro','38,40,42,44'],
  ['p13','ICANT Double Knee','calcas',269.9,319.9,5,'/products/icant-double-knee.svg','Calça double knee preta resistente.','','Preto','38,40,42,44'],
  ['p14','ICANT Sweatpants','calcas',109.9,139.9,15,'/products/icant-sweatpants.svg','Moletom preto confortável.','OFERTA','Preto','P,M,G,GG'],
  ['p15','ICANT Skate Low','calcados',349.9,399.9,8,'/products/icant-skate-low.svg','Tênis low preto com sola branca.','','Preto/Branco','38,39,40,41,42,43'],
  ['p16','ICANT Runner','calcados',309.9,359.9,4,'/products/icant-runner.svg','Tênis runner preto robusto.','ÚLTIMAS','Preto','38,39,40,41,42,43'],
  ['p17','ICANT Slide','calcados',159.9,189.9,16,'/products/icant-slide.svg','Slide preta com logo IC.','','Preto','37/38,39/40,41/42,43/44'],
  ['p18','ICANT Chunky','calcados',459.9,519.9,3,'/products/icant-chunky.svg','Tênis chunky preto de perfil urbano.','LIMITADO','Preto','38,39,40,41,42'],
  ['p19','ICANT Boot','calcados',499.9,569.9,3,'/products/icant-boot.svg','Bota preta urbana.','LIMITADO','Preto','38,39,40,41,42,43'],
  ['p20','ICANT Cap','acessorios',129.9,149.9,22,'/products/icant-cap.svg','Boné preto ICANT com ajuste traseiro.','','Preto','Único'],
  ['p21','ICANT Beanie','acessorios',99,119,18,'/products/icant-beanie.svg','Gorro preto ICANT.','','Preto','Único'],
  ['p22','ICANT Socks','acessorios',49.9,59.9,30,'/products/icant-socks.svg','Meias ICANT preto e branco.','','Preto,Branco','35-39,40-44'],
  ['p23','ICANT Belt','acessorios',129.9,149.9,10,'/products/icant-belt.svg','Cinto preto com fivela IC.','','Preto','P,M,G'],
  ['p24','ICANT Bag','acessorios',169.9,199.9,9,'/products/icant-bag.svg','Bolsa preta ICANT.','NOVO','Preto','Único'],
  ['p25','ICANT Keychain','acessorios',69.9,79.9,40,'/products/icant-keychain.svg','Chaveiro metálico ICANT.','','Prata','Único'],
];

export const products = rawProducts.map(([id,name,category,price,oldPrice,stock,imageUrl,description,badge,colors,sizes], index) => ({
  id, name, slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
  category, brand: 'ICANT', price, oldPrice, stock, imageUrl, images: [imageUrl], description, badge,
  colors: colors.split(','), sizes: sizes.split(','), gender: 'unissex', active: true, featured: index < 6,
  sold: Math.max(3, 126 - index * 4), rating: Number(Math.max(4.3, 4.9 - index * .02).toFixed(1)), createdAt: Date.now() - index * 86400000,
}));

export const initialState = {
  schemaVersion: 4,
  products,
  categories,
  banners: [{ id: 'hero-01', title: 'CANT? MAKE IT CAN.', subtitle: 'Streetwear feito para quem transforma limite em movimento.', buttonText: 'VER COLEÇÃO', link: '#catalogo', active: true }],
  coupons: [{ id: 'cup-01', code: 'ICANT10', type: 'percent', value: 10, minimum: 149, active: true, expiresAt: '' }],
  drops: [{ id: 'drop-01', name: 'FIRST IMPACT', date: '2026-08-15T19:00', active: true, productIds: ['p01','p05','p06','p24'] }],
  outfits: [
    { id: 'look-01', name: 'MONOCHROME 01', productIds: ['p20','p01','p05','p06'], active: true },
    { id: 'look-02', name: 'AFTER DARK', productIds: ['p21','p09','p11','p18'], active: true },
  ],
  reviews: [
    { id: 'rev-01', productId: 'p01', name: 'Cliente verificado', rating: 5, text: 'Caimento muito bom e tecido firme.', published: true, createdAt: Date.now() - 86400000 },
    { id: 'rev-02', productId: 'p05', name: 'Cliente verificado', rating: 5, text: 'A modelagem ficou exatamente como eu queria.', published: true, createdAt: Date.now() - 172800000 },
  ],
  notifications: [{ id: 'note-01', title: 'Bem-vindo à ICANT', message: 'Acompanhe os próximos drops.', active: true, createdAt: Date.now() }],
  settings: {
    storeName: 'ICANT', tagline: 'CANT? MAKE IT CAN.', announcement: 'FRETE GRÁTIS ACIMA DE R$ 399',
    heroTitle: 'CANT? MAKE IT CAN.', heroText: 'O limite termina quando você decide fazer acontecer.',
    contactEmail: '', instagram: '', whatsapp: '', shipping: 19.9, freeShipping: 399,
    supportText: 'Atendimento de segunda a sexta, das 9h às 18h.', accent: '#f1d7df', checkoutEnabled: true,
  },
  updatedAt: new Date().toISOString(),
};

export function cloneInitialState() {
  return JSON.parse(JSON.stringify(initialState));
}
