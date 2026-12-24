cd /tmp/cv; F='agent-proxy\|google\|Allowed\|README\|If a host\|^$\|Shell cwd'; M="with=king&mobs=horned,claw,brute,imp,horned,horned"
python3 - <<'P'
import json
for n in 'LPQ':
    c=json.load(open(f'/tmp/cv/f_{n}.json')); c['Lc']=[1.1,1.05,1.05]; c['A']=[0.82,0.77,0.95]; c['png']=True; json.dump(c,open(f'/tmp/cv/F_{n}.json','w'))
P
node title.mjs 1900 title_big.png | grep ERR
for n in $(echo ${1:-LPQ} | grep -o .); do case $n in L) S="w=1920&h=1080&ss=1.4"; T=".74 .02";; P) S="w=1080&h=1620&ss=1.4"; T=".98 .03";; Q) S="w=1200&h=1200&ss=1.4"; T=".96 .02";; esac
node shot.mjs "$S&$M" F_$n.json F_$n 2>&1 | grep -v "$F\|hazir"; done
