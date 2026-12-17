// ==== admin/90_inicio.js ====
// A aba "Mapa" (editor de traçado) ainda não existe: fica anunciada aqui até ganhar um arquivo próprio
// que chame Admin.registrarAba({ id: 'mapa', titulo: 'Mapa', montar(el) { ... } }).
if (!Admin.abas.some(a => a.id === 'mapa')) Admin.registrarAba({ id: 'mapa', titulo: 'Mapa', emBreve: true, descricao: 'Editor de traçado: em breve' });
Admin.iniciar();
