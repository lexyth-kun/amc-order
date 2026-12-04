#!/usr/bin/env python3
"""Pasang toggle dark mode animasi + blob button ke index.html AMC Order.

Cara pakai (di folder yang berisi index.html, amc-theme.css, amc-theme.js):
    python3 apply-theme-patch.py            # memakai ./index.html
    python3 apply-theme-patch.py path/index.html

Skrip membuat cadangan index.html.bak lalu menyisipkan 3 hal (aman dijalankan berulang):
  1. skrip kecil di <head> agar tema tersimpan langsung terpasang tanpa kedip,
  2. <link> ke amc-theme.css sebelum </head>,
  3. <script> amc-theme.js sebelum </body>.
"""
import shutil
import sys

path = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
s = open(path, encoding='utf-8').read()

if 'amc-theme.css' in s:
    print('Sudah terpasang, tidak ada yang diubah.')
    sys.exit(0)

shutil.copyfile(path, path + '.bak')

early = ("<script>try{if(localStorage.getItem('amc_order_theme')==='dark')"
         "document.documentElement.setAttribute('data-theme','dark')}catch(e){}</script>\n"
         '<link rel="stylesheet" href="./amc-theme.css">\n')

assert s.count('</head>') == 1, 'Tag </head> tidak ditemukan tepat satu kali'
s = s.replace('</head>', early + '</head>', 1)

i = s.rindex('</body>')
s = s[:i] + '<script src="./amc-theme.js" defer></script>\n' + s[i:]

open(path, 'w', encoding='utf-8').write(s)
print('Selesai. Cadangan:', path + '.bak')
