const path='/Users/eduardsekan/ChristApp/node_modules/';
const jwt=require(path+'jsonwebtoken'); const fs=require('fs');
const env=fs.readFileSync('/Users/eduardsekan/ChristApp/apps/backend/.env','utf8'); const sec=(env.match(/^JWT_SECRET=(.*)$/m)||[])[1].replace(/^["']|["']$/g,'');
exports.token=(sub)=>jwt.sign({sub},sec,{expiresIn:'1h'});
