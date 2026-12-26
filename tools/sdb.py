#!/usr/bin/env python3
"""A tiny client for the TV's developer port (26101). Works only while the TV is in developer mode
and its Host PC IP is this computer.
  sdb.py TV_IP "shell:0 kill EvEkran001"      stop the old service after an update
  sdb.py TV_IP "shell:0 debug EvEkran001.Launcher"   restart the page with a remote debugging port
"""
import socket,struct,sys,time
def pk(c,a,b,d=b''):
    n=int.from_bytes(c,'little');return struct.pack('<6I',n,a,b,len(d),sum(d)&0xffffffff,n^0xffffffff)+d
class Sdb:
    def __init__(s,ip):
        s.s=socket.create_connection((ip,26101),5);s.s.settimeout(8);s.s.sendall(pk(b'CNXN',0x01000000,4096,b'host::\0'));s.n=0
        while True:
            c,a,b,d=s.read()
            if c==b'CNXN':s.banner=d;break
            if c==b'AUTH':raise SystemExit('AUTH needed')
    def rx(s,n):
        b=b''
        while len(b)<n:
            x=s.s.recv(n-len(b))
            if not x:raise EOFError
            b+=x
        return b
    def read(s):
        c,a,b,l,_,_=struct.unpack('<6I',s.rx(24));return c.to_bytes(4,'little'),a,b,s.rx(l)
    def shell(s,cmd,t=4):
        s.n+=1;me=s.n;s.s.sendall(pk(b'OPEN',me,0,cmd.encode()+b'\0'));out=b'';e=time.time()+t
        while time.time()<e:
            try:c,a,b,d=s.read()
            except (socket.timeout,EOFError):break
            if c==b'WRTE':out+=d;s.s.sendall(pk(b'OKAY',me,a))
            if c==b'CLSE':break
        return out.decode(errors='replace')
if __name__=='__main__':
    k=Sdb(sys.argv[1])
    for c in sys.argv[2:]:print('>',c);print(k.shell(c))
