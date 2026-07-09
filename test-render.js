const fs = require('fs');
const content = fs.readFileSync('components/tasks/TaskComposerSheet.tsx', 'utf8');
console.log(content.match(/<([A-Z]\w+)/g).map(x => x.slice(1)).filter((v,i,a) => a.indexOf(v)===i));
