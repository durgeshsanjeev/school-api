const fs = require('fs');
const path = require('path');

const oldDir = path.join(__dirname, '../upload');
const newDir = path.join(__dirname, '../../upload');

function moveDir() {
    if (fs.existsSync(oldDir)) {
        if (!fs.existsSync(newDir)) {
            fs.mkdirSync(newDir, { recursive: true });
        }
        
        const files = fs.readdirSync(oldDir);
        files.forEach(file => {
            const oldPath = path.join(oldDir, file);
            const newPath = path.join(newDir, file);
            fs.renameSync(oldPath, newPath);
        });
        
        console.log(`Successfully moved ${files.length} files from src/upload to root upload folder.`);
        // Optional: remove old dir if empty
        // fs.rmdirSync(oldDir);
    } else {
        console.log('Source directory src/upload does not exist.');
    }
}

moveDir();
