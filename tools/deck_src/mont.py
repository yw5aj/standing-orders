from PIL import Image
I=lambda f,s:Image.open(f).convert('RGB').resize(s,1)
o=Image.new('RGB',(1830,3300),(40,0,40)); o.paste(I('menu_title.png',(1830,824)),(0,0)); o.paste(I('menu_campaign.png',(1830,824)),(0,828)); y=1656
for k,f in enumerate(('menu_setup','menu_options','menu_pause','p_m9')): o.paste(I(f+'.png',(913,411)),((k%2)*917,y+(k//2)*415))
y+=830
for k,f in enumerate(('title_en','campaign_en','setup_en','campaign_s','setup_s','options_s')): o.paste(I(f'menu_{f}.png',(608,296)),((k%3)*611,y+(k//3)*299))
o.crop((0,0,1830,y+600)).save('t.png')
