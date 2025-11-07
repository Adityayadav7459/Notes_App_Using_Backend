// index.js
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true })); // parse form data
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));


function toSafeFilename(title) {
  if (!title || typeof title !== 'string') title = 'untitled';
  // replace spaces with underscores, remove special chars
  const cleaned = title
    .trim()
    .replace(/\s+/g, '_')                   // spaces -> _
    .replace(/[^a-zA-Z0-9_\-\.]/g, '')      // remove special chars
    .slice(0, 80);                          // limit length
  return cleaned === '' ? 'untitled' + Date.now() : cleaned + '.txt';
}


function getAllTasks() {
  const folderPath = path.join(__dirname, 'files');

  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
  }

  const fileNames = fs.readdirSync(folderPath).filter(fn => fn.endsWith('.txt'));

  // return list in reverse chronological (newest first)
  return fileNames
    .map((fileName) => {
      const fullPath = path.join(folderPath, fileName);
      let content = '';
      try {
        content = fs.readFileSync(fullPath, 'utf8');
      } catch (err) {
        console.error('Error reading file', fullPath, err);
      }
      return {
        _id: fileName,                                      // keep filename as id
        title: fileName.replace('.txt', '').replace(/_/g, ' '),
        description: content
      };
    })
    .reverse();
}


app.get('/', (req, res) => {
  const files = getAllTasks();
  res.render('index', { files });
});


app.post('/add', (req, res) => {
  const { title = 'untitled', description = '' } = req.body;
  const filename = toSafeFilename(title);
  const filePath = path.join(__dirname, 'files', filename);

  // If file exists, append a timestamp to avoid overwrite
  const finalPath = fs.existsSync(filePath)
    ? path.join(__dirname, 'files', `${filename.replace('.txt', '')}_${Date.now()}.txt`)
    : filePath;

  fs.writeFile(finalPath, description, 'utf8', (err) => {
    if (err) {
      console.error('Error writing file:', err);
      return res.status(500).send('Internal Server Error. Check server logs.');
    }
    console.log('New task created:', finalPath);
    return res.redirect('/');
  });
});


//  Optional: Delete endpoint (uncomment route below if you want delete UI)

 app.post('/delete', (req, res) => {
   const { id } = req.body; // id should be file name like 'Buy_groceries.txt'
   const fp = path.join(__dirname, 'files', id);
   if (fs.existsSync(fp)) {
     fs.unlinkSync(fp);
   }
   res.redirect('/');
 });


// Edit routes: show edit form and handle updates
app.get('/edit/:id', (req, res) => {
  const { id } = req.params;
  const fp = path.join(__dirname, 'files', id);
  if (!fs.existsSync(fp)) {
    return res.redirect('/');
  }
  const content = fs.readFileSync(fp, 'utf8');
  const title = id.replace('.txt', '').replace(/_/g, ' ');
  res.render('edit', { id, title, description: content });
});

app.post('/edit', (req, res) => {
  const { id, title = '', description = '' } = req.body;
  const folderPath = path.join(__dirname, 'files');
  const oldPath = path.join(folderPath, id);

  if (!fs.existsSync(oldPath)) {
    return res.redirect('/');
  }

  // Build a safe filename from the new title
  const newSafe = toSafeFilename(title || id.replace('.txt', ''));
  const newPath = path.join(folderPath, newSafe);

  try {
    // If filename changed, rename (avoid overwrite)
    if (newSafe !== id) {
      let targetPath = newPath;
      if (fs.existsSync(targetPath)) {
        const base = newSafe.replace('.txt', '');
        targetPath = path.join(folderPath, `${base}_${Date.now()}.txt`);
      }
      fs.renameSync(oldPath, targetPath);
      // write new content to renamed file
      fs.writeFileSync(targetPath, description, 'utf8');
    } else {
      // same filename: just overwrite content
      fs.writeFileSync(oldPath, description, 'utf8');
    }
  } catch (err) {
    console.error('Error editing file:', err);
  }

  res.redirect('/');
});


app.listen(PORT, () => {
  console.log(`Server running at http://127.0.0.1:${PORT}`);
});
