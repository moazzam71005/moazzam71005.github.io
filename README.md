# moazzam71005.github.io

My portfolio: https://moazzam71005.github.io

Plain HTML, CSS and JavaScript with no build step. Edit a file, push, and GitHub Pages updates the site.

## Add a photo to the gallery

Open https://moazzam71005.github.io/add on a phone or computer, choose photos, write a caption and date, and publish. The same page edits and removes photos.

Pick "Work" for the Gallery or "Just for fun" for the Unsupervised section, where you can also write your thoughts. Choose several photos and tick "These belong together" to make an album; photos with the same album name are shown together. The section shows up once it has a photo. To rename it, change its heading in `index.html`.

The first time on each device it asks for a GitHub key (a fine-grained token). Limit it to this repository, with Contents set to Read and write. The key stays in that browser and is never part of this repository.

Without a key: drag pictures onto `add-photo.cmd` on the computer that has this folder. It needs Python and Pillow.

## Files

- `index.html`: all the text
- `cinescout.html`, `demo.js`: a simulated scan you can try. It is generated in the browser and contains no patient data
- `style.css`: colours and layout (colours are at the top)
- `add.html`, `add.js`, `add.css`: the add-photos page
- `vendor/heic-to.js`: opens iPhone HEIC photos on the add-photos page. [heic-to](https://github.com/hoppergee/heic-to) 1.6.7, unmodified, LGPL-3.0
- `main.js`: navigation, filters, gallery

Links ending in `?for=professor`, `?for=hiring` or `?for=student` open the short guide for that reader.

The skin lesion image comes from HAM10000 (CC BY-NC 4.0). Archivo and Kalam are licensed under the SIL OFL.
