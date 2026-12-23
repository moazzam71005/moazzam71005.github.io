# moazzam71005.github.io

My portfolio: https://moazzam71005.github.io

Plain HTML, CSS and JavaScript with no build step. Edit a file, push, and GitHub Pages updates the site.

## Add a photo to the gallery

1. Drag one or more pictures onto `add-photo.cmd`.
2. Type a caption and a date.
3. Answer `y` to publish.

The tool shrinks the picture and removes hidden details such as its location. It needs Python and Pillow (`python -m pip install pillow`).

To change or remove a photo, edit `gallery/photos.js`.

## Files

- `index.html`: all the text
- `cinescout.html`, `demo.js`: a simulated scan you can try. It is generated in the browser and contains no patient data
- `style.css`: colours and layout (colours are at the top)
- `main.js`: navigation, filters, gallery

Links ending in `?for=professor`, `?for=hiring` or `?for=student` open the short guide for that reader.

The skin lesion image comes from HAM10000 (CC BY-NC 4.0). Archivo is licensed under the SIL OFL.
