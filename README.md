<div align="center">

<img src="icon-192.png" width="96" alt="Ícone do app">

# Europa 2027

**Um app de viagem para planejar e acompanhar o roteiro, navegar pelas cidades e controlar os gastos.**

[![Abrir o app](https://img.shields.io/badge/abrir_o_app-1f3bb3?style=for-the-badge&logo=googlechrome&logoColor=white)](https://thiagobrites17.github.io/europa-2027/)

![PWA](https://img.shields.io/badge/PWA-instalável-ff5a3c?style=flat-square)
![Offline](https://img.shields.io/badge/funciona-offline-1f9d55?style=flat-square)
![Firebase](https://img.shields.io/badge/Firebase-login_+_dados-ffca28?style=flat-square&logo=firebase&logoColor=black)
![MapLibre](https://img.shields.io/badge/MapLibre-OpenStreetMap-2f6bff?style=flat-square&logo=openstreetmap&logoColor=white)
![Custo](https://img.shields.io/badge/custo-R%24_0-14161f?style=flat-square)

</div>

---

## ✨ O que o app faz

| | Recurso | Detalhes |
|---|---|---|
| ✈️ | **Roteiro geral** | Primeira aba: onde vocês estarão em cada período (cidade, dias, hotel, bate-voltas) e todos os deslocamentos com horários. |
| 🧭 | **Capa ilustrada** | Mapa caricato com figurinhas dos pontos turísticos, bandeiras tremulando e avião/trem animados; destaca onde vocês estão hoje e leva direto para o dia atual. |
| 🗓️ | **Roteiro dia a dia** | Linha do tempo com horários, tipo de atividade, notas e "feito". Abre sozinho no dia de hoje e mostra a próxima parada. |
| 🗺️ | **Mapa de ruas** | Pontos numerados do dia, rota a pé completa com distância e tempo de cada trecho. |
| 🧭 | **Navegação** | Instruções curva a curva em português, com voz, recálculo de rota e previsão de chegada. A pé ou de carro, à sua escolha, com troca durante o trajeto. Atalhos para Waze e Google Maps. |
| 💶 | **Controle de gastos** | Lançamentos em €, de cada um ou divididos (por % ou por valor); saldo do cartão C6 e do dinheiro de cada pessoa, euro médio, totais por tipo e por cidade; a planilha "Cartão C6" se atualiza sozinha com os lançamentos do app. |
| 📴 | **Sem internet** | Dados e mapas guardados no aparelho; tudo sincroniza quando a conexão volta. |
| 📊 | **Excel** | Exporta e importa roteiro, gastos e recargas em `.xlsx`. |
| 🔒 | **Acesso restrito** | Login com Google; só e-mails autorizados leem ou gravam dados. |

---

## 📱 Como usar

1. Abra **[thiagobrites17.github.io/europa-2027](https://thiagobrites17.github.io/europa-2027/)** e toque em **Entrar com Google**.
2. Instale na tela inicial:
   - **Android (Chrome):** menu ⋮ → *Adicionar à tela inicial*
   - **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*
3. Antes de viajar, no Wi-Fi: **Mais → Baixar mapas**.
4. Na rua: toque em **▶ Ir** em qualquer atividade e permita o acesso à localização.

---

## 🧱 Como é feito

```
Celular / navegador
│
├── index.html · style.css · app.js   → interface (sem build, JavaScript puro)
├── sw.js                             → cache offline do app e dos mapas
│
├── Firebase Authentication           → login com Google
├── Cloud Firestore                   → roteiro, gastos e recargas (com cache offline)
├── OpenFreeMap + MapLibre GL         → mapa vetorial de ruas
└── Valhalla (OpenStreetMap)          → rotas a pé e de carro, em português
```

Todos os serviços são gratuitos para uso pessoal. Nenhuma chave secreta fica no código: a configuração do Firebase é pública por natureza, e a proteção dos dados é feita pelas regras de segurança do Firestore.

---

## 🔐 Privacidade

- Este repositório contém **apenas código**. Roteiro, gastos e locais ficam no Firestore.
- Acesso aos dados só com login de e-mail autorizado (regra no servidor, não só na tela).
- Para liberar uma nova pessoa: adicionar o e-mail em `config.js` **e** nas regras do Firestore.

---

## 📂 Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura das telas |
| `style.css` | Visual (tema claro e escuro) |
| `app.js` | Toda a lógica: dados, mapa, navegação, gastos, Excel |
| `cover.js` · `cover-geo.js` | Capa: desenhos do mapa caricato e contornos dos países |
| `config.js` | Configuração do Firebase e e-mails autorizados |
| `sw.js` | Funcionamento offline |
| `manifest.webmanifest` | Instalação como app |
| `icon-192.png` · `icon-512.png` · `icon.svg` | Ícone do app (o `.svg` é o desenho original editável) |

---

## 🔄 Como atualizar

1. **Add file → Upload files** e arraste os arquivos novos (substituem os antigos).
2. Nome do commit no padrão **`vN: resumo curto`**.
3. Em ~1 minuto o site atualiza. No app, recarregue com **Ctrl + Shift + R** (no celular, feche e abra).

---

## 📝 Histórico

| Versão | O que mudou |
|---|---|
| **v6.1** | Remove os quadros de configuração e de importação da planilha "Cartão C6" (a sincronização pela macro substitui os dois) |
| **v6** | Sincronização nos dois sentidos com a planilha "Cartão C6": gastos e entradas num endereço compartilhado; a planilha envia o que mudou ao salvar (macro) e se atualiza com o app ao abrir |
| **v5.5** | Novo ícone: globo em neon branco com a rota Brasil → Europa e o π (T+T) como selo |
| **v5.4** | Nova aba **Geral** (roteiro geral: bases, datas, hotel e deslocamentos com horários) como primeira aba · tela Mais mais enxuta (sem os quadros de configuração da planilha e da voz, que já estão definidos) |
| **v5.3** | Envio para o Excel com as mesmas colunas da planilha (inclui Valor 2 em R$ pelo euro médio de cada um) · removido o "copiar para a planilha" (não é mais necessário) |
| **v5.2** | Planilha "Cartão C6" automática: o Excel busca os lançamentos e entradas do app sozinho (Power Query, link secreto só leitura) |
| **v5.1** | Divisão de gastos por porcentagem ou valor |
| **v5** | Gastos no formato da planilha "Cartão C6": sempre em €, por pessoa (Thiago/Tais) ou **dividido** (½ ½, por % ou por valor), tipo e pagamento (cartão/dinheiro), saldos e euro médio de cada um · copiar lançamentos direto para as tabelas do Excel (com fórmulas) · importar entradas e lançamentos da planilha |
| **v4.2** | Novo ícone: ilustração do casal em estilo anime, com avião e o Coliseu |
| **v4.1** | Atualizações do app chegam na hora (sem esperar o cache do navegador) |
| **v4** | Capa caricata: mapa com figurinhas dos pontos turísticos (Camp Nou, Duomos, Matterhorn…), bandeiras tremulando e avião/trem animados · botão para o momento atual · voz prefere vozes brasileiras naturais (Edge/Chrome) |
| **v3** | Pergunta a forma de deslocamento antes de navegar (a pé, carro, transporte público, Waze) · troca de modo durante a navegação · escolha da voz em português do Brasil |
| **v2** | Aviso claro de login negado · navegação em tela cheia sem sobreposição · rota de carro acima de 3 km · importação reconhece Excel ou JSON |
| **v1** | Primeira versão: login, roteiro, mapa, navegação a pé, gastos, Excel e modo offline |

## 🛣️ Próximos passos

- [ ] Acesso para a segunda pessoa
- [ ] Ingressos e reservas anexados às atividades
- [ ] Alerta de malas nos dias de troca de hotel
- [ ] Clima do dia em cada cidade
- [ ] Orçamento por cidade

---

<div align="center">
<sub>Feito com ☕ e muito planejamento.</sub>
</div>
