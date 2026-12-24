::  the rules of %entropy. pure: a seed and a list of moves always give the same run
::
::    tools/engine.mjs is the same rules in javascript, for balancing and for checking
::    this file (tools/parity.mjs). change both together.
::
/-  *entropy
|%
::  goes up whenever the same seed and moves would play out differently
++  version  1
++  ships   `(list @tas)`~[%comet %moon %planet %star %galaxy]
++  codes   `(list @tas)`~[%hoon %nock %jet %desk %scry %pill %kelvin %loom]
++  common  `(list @tas)`~[%comet %moon %planet %packet %kelvin %pill]
++  uncom   `(list @tas)`~[%desk %star %hoon %scry %nock %void %loom]
++  rares   `(list @tas)`~[%galaxy %sigil %jet %senate]
++  all-vanes
  `(list @tas)`~[%ames %behn %clay %dill %eyre %ford %gall %iris %jael %khan %lick %arvo]
++  all-events
  `(list @tas)`~[%sponsor %ota %partition %escape %corrupt %revolt %packet %zero]
++  dues    `(list @ud)`~[80 130 200 300 440 600 800 1.050 1.350 1.750 2.200 2.800]
++  last-cycle  12
++  per-cycle   5
++  rows
  ^-  (list (list @ud))
  :~  ~[0 1 2 3 4]  ~[5 6 7 8 9]  ~[10 11 12 13 14]
      ~[0 5 10]  ~[1 6 11]  ~[2 7 12]  ~[3 8 13]  ~[4 9 14]
  ==
++  base
  |=  sym=@tas
  ^-  @ud
  ?+  sym  0
    %comet   1
    %moon    1
    %planet  3
    %star    2
    %galaxy  5
    %packet  2
    %kelvin  1
    %pill    1
    %desk    1
    %hoon    2
    %scry    2
    %nock    1
    %sigil   3
    %jet     2
  ==
++  is-ship  |=(s=@tas ?=(?(%comet %moon %planet %star %galaxy) s))
++  is-code  |=(s=@tas ?=(?(%hoon %nock %jet %desk %scry %pill %kelvin %loom) s))
++  up
  |=  s=@tas
  ^-  @tas
  ?+(s %galaxy %comet %moon, %moon %planet, %planet %star, %star %galaxy)
++  down
  |=  s=@tas
  ^-  @tas
  ?+(s %comet %moon %comet, %planet %moon, %star %planet, %galaxy %star)
++  sub0  |=([a=@ud b=@ud] ?:((gth b a) 0 (sub a b)))
++  put-at
  |=  [l=(list (unit item)) i=@ud x=item]
  ^-  (list (unit item))
  (snap l i `(unit item)``x)
::  the up to eight cells around one
++  near
  |=  i=@ud
  ^-  (list @ud)
  =/  x  (mod i 5)
  =/  y  (div i 5)
  %+  skim  (gulf 0 14)
  |=  j=@ud
  =/  a  (mod j 5)
  =/  b  (div j 5)
  ?&  !=(i j)
      (lte (sub (max a x) (min a x)) 1)
      (lte (sub (max b y) (min b y)) 1)
  ==
::
++  new
  |=  seed=@ud
  ^-  game
  =/  g=game
    :*  rng=(end [0 64] seed)  phase=%run  cycle=1  spins=per-cycle
        energy=0  score=0  heat=0  next=0  pool=~  vanes=~  offer=~
        event=~  rolls=0  packs=0  clay=&  last=~  end=~
    ==
  =.  g
    %+  roll  `(list @tas)`~[%comet %comet %comet %planet %planet %moon %packet %kelvin]
    |=  [s=@tas a=_g]
    (~(add go a) s)
  =^  s  g  (~(pick go g) common)
  =.  g  (~(add go g) s)
  =^  t  g  (~(pick go g) common)
  (~(add go g) t)
::  +play: the whole run again, or ~ if a move in it wasn't allowed. moves: oldest first
++  play
  |=  [seed=@ud moves=(list move)]
  ^-  (unit game)
  =/  g  (new seed)
  |-  ^-  (unit game)
  ?~  moves  `g
  =/  n  (~(act go g) i.moves)
  ?~  n  ~
  $(g u.n, moves t.moves)
::
++  go
  |_  g=game
  ++  rnd
    |=  n=@ud
    ^-  [@ud game]
    =/  r  (end [0 64] (^add (mul rng.g 6.364.136.223.846.793.005) 1.442.695.040.888.963.407))
    [(mod (rsh [0 33] r) n) g(rng r)]
  ++  pick
    |=  l=(list @tas)
    ^-  [@tas game]
    =^  i  g  (rnd (lent l))
    [(snag i l) g]
  ++  has   |=(v=@tas ?=(^ (find ~[v] vanes.g)))
  ++  rank
    ^-  @ud
    ?:  (gte cycle.g 11)  4
    ?:  (gte cycle.g 8)   3
    ?:  (gte cycle.g 5)   2
    ?:  (gte cycle.g 3)   1
    0
  ++  add
    |=  sym=@tas
    ^-  game
    g(next +(next.g), pool (snoc pool.g `item`[next.g sym 0]))
  ++  drop   |=(id=@ud g(pool (skip pool.g |=(i=item =(id id.i)))))
  ++  toss   |=(sym=@tas g(pool (skip pool.g |=(i=item =(sym sym.i)))))
  ++  count  |=(sym=@tas (lent (skim pool.g |=(i=item =(sym sym.i)))))
  ++  due    (snag (dec cycle.g) dues)
  ++  roll-cost
    ?:  &((has %dill) =(0 rolls.g))  0
    (mul cycle.g (bex rolls.g))
  ++  pack-cost
    ?:  &((has %khan) =(0 packs.g))  0
    :(mul 3 cycle.g +(packs.g))
  ++  gain  |=(n=@ud g(energy (^add energy.g n), score (^add score.g n)))
  ++  pay   |=(n=@ud g(energy (sub0 energy.g n)))
  ++  cool  |=(n=@ud g(heat (sub0 heat.g n)))
  ++  warm  |=(n=@ud g(heat (^add heat.g n)))
  ::  +deal: a new offer of n symbols
  ++  deal
    |=  n=@ud
    ^-  game
    =.  offer.g  ~
    |-  ^-  game
    ?:  =(0 n)  g
    =^  r  g  (rnd 100)
    =/  rare  +(cycle.g)
    =/  unc   (^add 15 (mul 3 cycle.g))
    =^  s  g
      (pick ?:((lth r rare) rares ?:((lth r (^add rare unc)) uncom common)))
    $(n (dec n), offer.g (snoc offer.g s))
  ::  +act: one move, or ~ if it isn't allowed now
  ++  act
    |=  m=move
    ^-  (unit game)
    ?-    -.m
        %exec  ?.(=(%run phase.g) ~ `exec)
        %skip
      ?.  =(%offer phase.g)  ~
      =?  g  (has %iris)  (gain (mul 5 cycle.g))
      `after
        %pick
      ?.  &(=(%offer phase.g) (lth i.m (lent offer.g)))  ~
      =.  g  (add (snag i.m offer.g))
      `after
        %roll
      =/  c  roll-cost
      ?.  &(=(%offer phase.g) (gte energy.g c))  ~
      =/  n  (lent offer.g)
      =.  g  g(energy (sub energy.g c), rolls +(rolls.g))
      `(deal n)
        %pack
      =/  c  pack-cost
      ?.  ?&  |(=(%run phase.g) =(%offer phase.g))
              (gte energy.g c)
              (gth (lent pool.g) 1)
              (lien pool.g |=(i=item =(id.i i.m)))
          ==
        ~
      =.  g  g(energy (sub energy.g c), packs +(packs.g))
      =.  g  (cool 15)
      `(drop i.m)
        %vane
      ?.  &(=(%vane phase.g) (lth i.m (lent offer.g)))  ~
      =.  vanes.g  (snoc vanes.g (snag i.m offer.g))
      `(turn-over 0)
        %yes   ?.(=(%event phase.g) ~ `(happen &))
        %no    ?.(=(%event phase.g) ~ `(happen |))
    ==
  ::  +after: a symbol was taken or passed over
  ++  after
    ^-  game
    =.  offer.g  ~
    ?.  =(0 spins.g)  g(phase %run)
    ?:  (lth energy.g due)  g(phase %over, end `%short)
    =.  energy.g  (sub energy.g due)
    ?:  =(last-cycle cycle.g)  g(phase %over, end `%won)
    ?:  =(0 (mod cycle.g 2))
      =^  e  g  (pick all-events)
      g(phase %event, event `e)
    =.  phase.g  %vane
    =/  l  (skip all-vanes has)
    =/  n  3
    |-  ^-  game
    ?:  =(0 n)  g
    =^  v  g  (pick l)
    $(n (dec n), offer.g (snoc offer.g v), l (skip l |=(x=@tas =(x v))))
  ++  turn-over
    |=  less=@ud
    ^-  game
    %=  g
      cycle  +(cycle.g)
      spins  (sub ?:((has %behn) +(per-cycle) per-cycle) less)
      packs  0
      clay   &
      phase  %run
      offer  ~
      event  ~
    ==
  ++  happen
    |=  yes=?
    ^-  game
    =/  c  cycle.g
    =/  e  (need event.g)
    =.  g
      ?+    e  g
          %sponsor
        ?.  yes  (gain (mul 10 c))
        =.  g  (add %star)
        =.  g  (add %breach)
        (add %breach)
          %ota
        ?.  yes  (warm 8)
        =.  g  (cool 25)
        =^  i  g  (rnd (lent pool.g))
        (drop id:(snag i pool.g))
          %partition  ?.(yes (warm 10) (gain (mul 15 c)))
          %escape
        ?.  yes  (add %moon)
        =.  g  (pay (mul 8 c))
        g(pool (turn pool.g |=(i=item ?:(=(%moon sym.i) i(sym %planet) i))))
          %corrupt
        ?:  yes
          =.  g  (pay (mul 8 c))
          (toss %breach)
        =.  g  (add %breach)
        =.  g  (add %breach)
        =^  s  g  (pick rares)
        (add s)
          %revolt
        ?.  yes  (warm 6)
        =.  g  (gain :(mul 6 c (count %moon)))
        (toss %moon)
          %packet
        ?.  yes  (cool 5)
        =^  r  g  (rnd 2)
        ?:  =(0 r)
          =.  g  (add %breach)
          (add %breach)
        =^  s  g  (pick rares)
        (add s)
          %zero  ?.(yes g g(heat 0, energy (div energy.g 2)))
      ==
    ?:  (gte heat.g 100)  g(phase %over, end `%heat)
    (turn-over ?:(&(yes =(%partition e)) 1 0))
  ::  +exec: run the machine once
  ++  exec
    ^-  game
    =^  grid  g  draw
    =/  first  grid
    =|  hit=(set @ud)
    =|  notes=(list note)
    ::  live: something there that hasn't been wiped
    =/  sym-of
      |=  [r=(list (unit item)) h=(set @ud) i=@ud]
      ^-  @tas
      =/  c  (snag i r)
      ?~  c  %$
      ?:  (~(has in h) i)  %$
      sym.u.c
    ::  breaches wipe a neighbour and go
    =/  i  0
    |-  ^-  game
    ?:  (lth i 15)
      ?.  =(%breach (sym-of grid hit i))  $(i +(i))
      =/  t=(list @ud)
        (skip (near i) |=(j=@ud ?=(?(%$ %breach) (sym-of grid hit j))))
      ?~  t  $(i +(i))
      =^  k  g  (rnd (lent t))
      =/  j  (snag k `(list @ud)`t)
      =.  g  (drop id:(need (snag i grid)))
      ?:  &((has %clay) clay.g)
        $(i +(i), clay.g |, hit (~(put in hit) i), notes (snoc notes `note`[%save i j]))
      =/  x=item  (need (snag j grid))
      =?  g  =(%comet sym.x)  (drop id.x)
      =.  x  ?:((is-ship sym.x) x(sym (down sym.x)) x(n 0))
      %=  $
        i      +(i)
        hit    (~(gas in hit) ~[i j])
        grid   (put-at grid j x)
        notes  (snoc notes `note`[%breach i j])
      ==
    ::  hoon raises a neighbouring ship and is spent
    =/  i  0
    |-  ^-  game
    ?:  (lth i 15)
      ?.  =(%hoon (sym-of grid hit i))  $(i +(i))
      =/  t=(list @ud)
        %+  skim  (near i)
        |=(j=@ud ?=(?(%comet %moon %planet %star) (sym-of grid hit j)))
      ?~  t  $(i +(i))
      =^  k  g  (rnd (lent t))
      =/  j  (snag k `(list @ud)`t)
      =/  x=item  (need (snag j grid))
      =.  g  (drop id:(need (snag i grid)))
      $(i +(i), grid (put-at grid j x(sym (up sym.x))), notes (snoc notes `note`[%hoon i j]))
    ::  what each cell pays
    =/  at     |=(i=@ud (sym-of grid hit i))
    =/  side   |=([i=@ud s=@tas] (lent (skim (near i) |=(j=@ud =(s (at j))))))
    =/  all    (gulf 0 14)
    =/  free   (lent (skim grid |=(c=(unit item) =(~ c))))
    =/  fleet  (lent (skim all |=(i=@ud (is-ship (at i)))))
    =/  gall   (has %gall)
    =/  eyre   (has %eyre)
    =/  ames   (has %ames)
    =/  pays=(list [v=@ud m=@ud])
      %+  turn  all
      |=  i=@ud
      ^-  [v=@ud m=@ud]
      =/  s  (at i)
      ?:  =(%$ s)  [0 1]
      =/  v=@ud
        ?+    s  (base s)
            %comet   +((side i %comet))
            %moon    ?:(=(0 (side i %planet)) 1 3)
            %packet  :(mul 2 ?:(?=(?(%0 %4) (mod i 5)) 2 1) ?:(eyre 3 1))
            %desk    +(n:(need (snag i grid)))
            %void    free
            %loom    (div heat.g 5)
            %senate  (mul 2 fleet)
        ==
      =?  v  &(ames (is-ship s))  +(v)
      =/  m=@ud
        ?.  =(%planet s)  1
        %+  roll  (near i)
        |=  [j=@ud a=_1]
        ?.(=(%star (at j)) a (mul a (^add 2 (side j %galaxy))))
      [v ?:(&(gall (is-code s)) (mul 2 m) m)]
    ::  nock runs its best neighbour again
    =.  pays
      =/  was  pays
      %+  turn  all
      |=  i=@ud
      ^-  [v=@ud m=@ud]
      =/  p  (snag i was)
      ?.  =(%nock (at i))  p
      =/  best
        %+  roll  (near i)
        |=  [j=@ud a=@ud]
        ?:  ?=(?(%$ %nock) (at j))  a
        =/  q  (snag j was)
        (max a (mul v.q m.q))
      p(v (^add v.p (mul best +((mul 2 (side i %jet))))))
    ::  constellations: three or more alike in a line
    =/  runs=(list [what=@tas at=(list @ud)])
      (zing (turn rows |=(r=(list @ud) (line (turn r |=(i=@ud [i (at i)]))))))
    =.  pays
      %+  roll  runs
      |=  [r=[what=@tas at=(list @ud)] a=_pays]
      =/  k  (bex (sub (lent at.r) 2))
      %+  roll  at.r
      |=  [i=@ud b=_a]
      =/  p  (snag i b)
      (snap b i p(m (mul k m.p)))
    =/  sum
      %+  roll  all
      |=([i=@ud a=@ud] ?:(=(%$ (at i)) a (^add a (mul v:(snag i pays) m:(snag i pays)))))
    =/  total  (div (mul sum (^add 100 heat.g)) 100)
    =?  total  (has %jael)  (div (mul total (^add 100 (mul 15 rank))) 100)
    =?  total  &((has %arvo) =(1 spins.g))  (mul 2 total)
    =.  g  (gain total)
    ::  heat
    =/  was   heat.g
    =/  many  |=(s=@tas (lent (skim all |=(i=@ud =(s (at i))))))
    =/  hot   :(^add 5 (lent runs) (mul 2 (many %loom)))
    =/  cold  (mul (many %kelvin) ?:((has %lick) 4 2))
    =.  heat.g  (sub0 (^add heat.g hot) cold)
    =/  scrys  (many %scry)
    ::  what the ground looks like after: grown desks, booted pills, fused ships
    =/  i  0
    |-  ^-  game
    ?:  (lth i 15)
      =/  s  (at i)
      ?.  ?=(?(%desk %pill) s)  $(i +(i))
      =/  x=item  (need (snag i grid))
      =.  n.x  +(n.x)
      ?.  &(=(%pill s) (gte n.x 3))  $(i +(i), grid (put-at grid i x))
      =^  y  g  (pick uncom)
      $(i +(i), grid (put-at grid i x(sym y, n 0)), notes (snoc notes `note`[%boot i i]))
    =^  fused=(list note)  grid
      ^-  [(list note) (list (unit item))]
      ?.  (has %ford)  [*(list note) grid]
      %+  roll  runs
      |=  [r=[what=@tas at=(list @ud)] a=[no=(list note) gr=_grid]]
      ?.  (is-ship what.r)  a
      =/  l  (skim at.r |=(i=@ud (is-ship (sym-of gr.a hit i))))
      ?~  l  a
      =/  x=item  (need (snag i.l gr.a))
      ?:  =(%galaxy sym.x)  a
      [(snoc no.a `note`[%ford i.l i.l]) (put-at gr.a i.l x(sym (up sym.x)))]
    =.  notes  (weld notes fused)
    =/  cells
      %+  turn  all
      |=  i=@ud
      ^-  cell
      =/  a  (snag i first)
      ?~  a  ~
      =/  p  (snag i pays)
      =/  h  (~(has in hit) i)
      `[sym.u.a sym:(need (snag i grid)) ?:(h 0 (mul v.p m.p)) m.p h]
    ::  write the grid back to the pool
    =/  put=(map @ud item)
      (malt (murn grid |=(c=(unit item) ?~(c ~ `[id.u.c u.c]))))
    =.  pool.g  (turn pool.g |=(i=item (~(gut by put) id.i i)))
    =.  spins.g  (dec spins.g)
    =/  sp=spin
      [cells (turn runs |=([* at=(list @ud)] at)) sum total was heat.g notes |]
    ?:  (gte heat.g 100)
      g(last `sp, phase %over, end `%heat)
    =^  r  g  (rnd 200)
    =/  crack  (lth r heat.g)
    =?  g  crack  (add %breach)
    =.  g  g(last `sp(crack crack), rolls 0, phase %offer)
    (deal (^add 3 (min 2 scrys)))
  ::  +draw: fifteen cells from the pool, padded with blanks
  ++  draw
    ^-  [(list (unit item)) game]
    =/  bag=(list (unit item))  (turn pool.g |=(i=item `i))
    =?  bag  (lth (lent bag) 15)
      (weld bag (reap (sub 15 (lent bag)) *(unit item)))
    =/  i  0
    |-  ^-  [(list (unit item)) game]
    ?:  =(15 i)  [(scag 15 bag) g]
    =^  k  g  (rnd (sub (lent bag) i))
    =/  j  (^add i k)
    =/  a  (snag i bag)
    =/  b  (snag j bag)
    $(i +(i), bag (snap (snap bag i b) j a))
  ::  +line: the constellations along one row. sigils stand in for anything
  ++  line
    |=  r=(list [i=@ud s=@tas])
    ^-  (list [what=@tas at=(list @ud)])
    ?:  (lth (lent r) 3)  ~
    =/  [what=@tas n=@ud]
      =/  l  r
      =|  n=@ud
      =/  what=@tas  %sigil
      |-  ^-  [@tas @ud]
      ?~  l  [what n]
      ?:  ?=(?(%$ %breach) s.i.l)  [what n]
      ?:  =(%sigil s.i.l)  $(l t.l, n +(n))
      ?:  =(%sigil what)  $(l t.l, n +(n), what s.i.l)
      ?.  =(what s.i.l)  [what n]
      $(l t.l, n +(n))
    ?:  (lth n 3)  $(r (slag 1 r))
    [[what (turn (scag n r) |=([i=@ud *] i))] $(r (slag n r))]
  --
--
