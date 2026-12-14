a=open('film.mjs').read()
a=a[:a.index('function path')]+open('gameplay.txt').read()+a[a.index('function frame'):]
a=a[:a.index(' else if(T<13)')]+''' else if(T<18)game(T-8.5,false)
 else if(T<21)game(T-18,false,true)
'''+a[a.index(' else if(T<26)'):]
a=a[:a.index(' else if(T<39)')]+''' else if(T<44)game(T-34,true)
 else if(T<47)game(T-44,true,true)
'''+a[a.index(' else if(T<47)')+len(' else if(T<47)trip(T-44,true)'):]
a=a.replace(' dust(T,r)',' if(T<8.5||T>=21&&T<34||T>=47)dust(T,r)').replace('4.5,13,30,39,51','4.5,30,51').replace('18,26,47','26,47').replace('1,3,6.5,10,15,17,20,24,28,32,37,41,43,46,50,52,54,56,58,59,59.5','10,13.4,16.5,20,36,39.4,43,46,50')
open('game.mjs','w').write(a)
