# 片名四个字：一笔一笔画的，等宽、方头、45 度折角。python3 tools/build-mark.py 写 css/fonts/mark.svg
S={'一':['M5 50H95'],
'切':['M3 39H45','M23 9V78L32 87H45','M53 21H93V77L83 87H72','M71 21V56L50 91'],
'正':['M8 13H92','M51 13V88','M51 48H85','M25 40V88','M3 88H97'],
'常':['M50 5V23','M22 7L31 21','M78 7L69 21','M7 39V25H93V39','M29 38H71V55H29Z','M16 90V67H84V79L75 88H68','M50 55V98']}
g=''.join(f'<path transform="translate({i*136} 0)" d="{"".join(S[c])}"/>' for i,c in enumerate('一切正常'))
open(__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))) + '/css/fonts/mark.svg', 'w', encoding='utf8').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 508 100"><title>一切正常</title><g fill="none" stroke="#f4f8ff" stroke-width="4.6" stroke-linecap="butt" stroke-linejoin="miter">{g}</g></svg>\n')
