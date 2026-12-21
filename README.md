# drágea

Sistema de farmácia com pacientes, medicamentos e vendas. Node, Express e MongoDB.

## Rodar

Precisa do Node 20 ou mais novo e do MongoDB ligado em `127.0.0.1:27017`.

```bash
cd "AC! 3°tri"
npm install
node server.js
```

- `http://localhost:3000`: apresentação, com a história em 3D e o filme
- `http://localhost:3000/app`: o sistema

`PORT`, `MONGO_URL` e `MONGO_DB` mudam a porta e o banco.

## Onde fica cada coisa

- `server.js`: rotas das páginas e dos cadastros
- `public/css/marca.css`: cores, fontes, logo, caixinha e cupom
- `public/js/cena.js`: a cena 3D (cápsula, cartela, frasco e grânulos)
- `public/js/landing.js`: o que acontece em cada trecho da rolagem
- `public/js/app.js` e `public/js/form.js`: o sistema e os formulários
- `public/modelos/dragea.glb`: as peças 3D
- `public/video/`: o filme, a capa e as legendas

Para conferir um momento da história parado, abra `/?em=4.1` (de 0 a 9).
