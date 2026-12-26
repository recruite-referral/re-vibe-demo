import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',proxy:{'/api/pages-demo':{target:'https://re-vibe-demo.tsuguaki-toya.chatgpt.site',changeOrigin:true,headers:{origin:'https://recruite-referral.github.io'}}}}});
await server.listen();
server.printUrls();
