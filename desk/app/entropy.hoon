::  entropy: a slot-machine roguelike. the ship runs the game; the page draws it
::
::    serves a web ui at /apps/entropy and a small json api, owner only:
::
::      GET   /apps/entropy/api/state    both runs, today's number, past runs
::      POST  /apps/entropy/api/new      {mode: "free"}   drop the open run, start another
::      POST  /apps/entropy/api/act      {mode, a, i?}    one move
::      POST  /apps/entropy/api/replay   {seed, moves}    play a list of moves from a seed
::
::    the daily run has the same seed on every ship, and one go a day.
::
/-  *entropy
/+  default-agent, dbug, server, rules=entropy
|%
+$  versioned-state  $%(state-0)
::  daily: the last daily run begun, finished or not
::  past:  newest first
+$  state-0
  $:  %0
      daily=(unit run)
      free=(unit run)
      past=(list past)
  ==
+$  card  card:agent:gall
++  keep  500
--
::
%-  agent:dbug
=|  state-0
=*  state  -
^-  agent:gall
=<
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent this %|) bowl)
    hc    ~(. +> bowl)
::
++  on-init
  ^-  (quip card _this)
  [[%pass /eyre/connect %arvo %e %connect [~ /apps/entropy] dap.bowl]~ this]
++  on-save  !>(state)
++  on-load
  |=  old=vase
  ^-  (quip card _this)
  `this(state !<(versioned-state old))
::
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?.  =(%handle-http-request mark)  (on-poke:def mark vase)
  =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
  =^  cards  state  (handle:hc eyre-id req)
  [cards this]
::
++  on-watch
  |=  =path
  ^-  (quip card _this)
  ?:  ?=([%http-response @ ~] path)  `this
  (on-watch:def path)
::
++  on-arvo
  |=  [=wire =sign-arvo]
  ^-  (quip card _this)
  ?.  ?=([%eyre %connect ~] wire)  (on-arvo:def wire sign-arvo)
  ?>  ?=([%eyre %bound *] sign-arvo)
  ~?  !accepted.sign-arvo  [dap.bowl %eyre-bind-failed binding.sign-arvo]
  `this
::
++  on-agent  on-agent:def
++  on-peek   on-peek:def
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
::
|_  =bowl:gall
::  days since 2026, by UTC
++  today  `@ud`(div (sub now.bowl ~2026.1.1) ~d1)
++  day-seed  |=(d=@ud `@ud`(end [0 52] (shax (jam [%entropy d]))))
++  begin
  |=  day=(unit @ud)
  ^-  run
  =/  seed  ?~(day (end [0 52] eny.bowl) (day-seed u.day))
  [seed day now.bowl ~ (new:rules seed)]
::
++  handle
  |=  [eyre-id=@ta req=inbound-request:eyre]
  ^-  (quip card state-0)
  =/  give  (cury give-simple-payload:app:server eyre-id)
  =/  rl    (parse-request-line:server url.request.req)
  =/  site=(list @t)  ?.(?=([%apps %entropy *] site.rl) ~ t.t.site.rl)
  =*  method  method.request.req
  ?.  authenticated.req
    ?:  ?=([%api *] site)  [(give (fail 403 'login required')) state]
    [(give (login-redirect:gen:server request.req)) state]
  ?.  ?=([%api @ ~] site)
    ?.  ?=(?(%'GET' %'HEAD') method)  [(give (fail 405 'no')) state]
    =/  =path
      ?+  [site ext.rl]  /
        [~ *]                     /web/index/html
        [[%app ~] [~ %js]]        /web/app/js
        [[%art ~] [~ %js]]        /web/art/js
        [[%style ~] [~ %css]]     /web/style/css
        [[%icon ~] [~ %svg]]      /web/icon/svg
        [[%sharetech ~] [~ %woff2]]  /web/sharetech/woff2
        [[%jetbrains ~] [~ %woff2]]  /web/jetbrains/woff2
      ==
    ?~  path  [(give not-found:gen:server) state]
    [(give (file path)) state]
  ?:  ?=(%state i.t.site)  [(give (json-response:gen:server state-json)) state]
  ?.  ?=(%'POST' method)  [(give (fail 405 'no')) state]
  =/  jon=(unit json)  ?~(body.request.req ~ (de:json:html q.u.body.request.req))
  ?.  ?=([~ %o *] jon)  [(give (fail 400 'bad request')) state]
  =/  str  |=(k=@t `@t`=/(v (~(get by p.u.jon) k) ?:(?=([~ %s *] v) p.u.v '')))
  =/  num  |=(k=@t `@ud`=/(v (~(get by p.u.jon) k) ?:(?=([~ %n *] v) (fall (rush p.u.v dem) 0) 0)))
  =/  daily-mode  =('daily' (str 'mode'))
  ?+    i.t.site  [(give not-found:gen:server) state]
      %new
    ?:  daily-mode
      ::  one a day, and yesterday's can still be finished
      ?:  ?&(?=(^ daily) |(=(`today day.u.daily) !=(%over phase.game.u.daily)))
        [(give (fail 409 'already begun')) state]
      =.  daily  `(begin `today)
      [(give (json-response:gen:server state-json)) state]
    =.  free  `(begin ~)
    [(give (json-response:gen:server state-json)) state]
  ::
      %act
    =/  r  ?:(daily-mode daily free)
    ?~  r  [(give (fail 409 'no run')) state]
    =/  m  (to-move (str 'a') (num 'i'))
    ?~  m  [(give (fail 400 'bad move')) state]
    =/  g  (~(act go:rules game.u.r) u.m)
    ?~  g  [(give (fail 409 'not now')) state]
    =.  u.r  u.r(moves [u.m moves.u.r], game u.g)
    =.  state  ?:(daily-mode state(daily r) state(free r))
    =?  past  ?=(^ end.u.g)
      (scag keep `(list ^past)`[[seed.u.r day.u.r now.bowl score.u.g cycle.u.g u.end.u.g moves.u.r] past])
    [(give (json-response:gen:server (run-json u.r))) state]
  ::
      %replay
    =/  ms=(list (unit move))
      =/  v  (~(get by p.u.jon) 'moves')
      ?.  ?=([~ %a *] v)  ~
      %+  turn  p.u.v
      |=  j=json
      ^-  (unit move)
      ?.  ?=([%a [%s *] *] j)  ~
      (to-move p.i.p.j ?.(?=([[%n *] *] t.p.j) 0 (fall (rush p.i.t.p.j dem) 0)))
    ?:  |((gth (lent ms) 2.000) (lien ms |=(m=(unit move) ?=(~ m))))
      [(give (fail 400 'bad moves')) state]
    =/  g  (play:rules (num 'seed') (turn ms need))
    ?~  g  [(give (fail 409 'a move there is not allowed')) state]
    [(give (json-response:gen:server (game-json u.g))) state]
  ==
::
++  to-move
  |=  [a=@t i=@ud]
  ^-  (unit move)
  ?+  a  ~
    %exec  `[%exec ~]
    %pick  `[%pick i]
    %skip  `[%skip ~]
    %roll  `[%roll ~]
    %pack  `[%pack i]
    %vane  `[%vane i]
    %yes   `[%yes ~]
    %no    `[%no ~]
  ==
::
++  fail
  |=  [code=@ud why=@t]
  ^-  simple-payload:http
  :-  [code ['content-type' 'application/json']~]
  `(as-octs:mimes:html (en:json:html [%o (my ['error' s+why] ~)]))
++  file
  |=  =path
  ^-  simple-payload:http
  =/  pax  (weld /(scot %p our.bowl)/[q.byk.bowl]/(scot %da now.bowl) path)
  =/  ext  (rear path)
  =/  type
    ?+  ext  'text/plain'
      %html   'text/html; charset=utf-8'
      %js     'text/javascript; charset=utf-8'
      %css    'text/css; charset=utf-8'
      %svg    'image/svg+xml'
      %woff2  'font/woff2'
    ==
  =/  body=octs
    ?:  ?=(%woff2 ext)  .^(octs %cx pax)
    (as-octs:mimes:html .^(@t %cx pax))
  :_  `body
  [200 ~[['content-type' type] ['cache-control' ?:(?=(%woff2 ext) 'max-age=604800' 'no-cache')]]]
::
++  state-json
  ^-  json
  =,  enjs:format
  %-  pairs
  :~  ['ship' s+(scot %p our.bowl)]
      ['day' (numb today)]
      ['left' (numb (div (sub ~d1 (mod (sub now.bowl ~2026.1.1) ~d1)) ~s1))]
      ['daily' ?~(daily ~ (run-json u.daily))]
      ['free' ?~(free ~ (run-json u.free))]
      :-  'past'
      :-  %a
      %+  turn  (scag 60 past)
      |=  p=^past
      %-  pairs
      :~  ['day' ?~(day.p ~ (numb u.day.p))]
          ['at' (time at.p)]
          ['score' (numb score.p)]
          ['cycle' (numb cycle.p)]
          ['end' s+end.p]
      ==
  ==
++  run-json
  |=  r=run
  ^-  json
  (pairs:enjs:format ~[['day' ?~(day.r ~ (numb:enjs:format u.day.r))] ['moves' (numb:enjs:format (lent moves.r))] ['game' (game-json game.r)]])
++  game-json
  |=  g=game
  ^-  json
  =,  enjs:format
  =/  ta  |=(l=(list @tas) `json`[%a (turn l |=(t=@tas s+t))])
  =/  na  |=(l=(list @ud) `json`[%a (turn l numb)])
  =/  go  ~(. go:rules g)
  %-  pairs
  :~  ['phase' s+phase.g]
      ['cycle' (numb cycle.g)]
      ['spins' (numb spins.g)]
      ['energy' (numb energy.g)]
      ['score' (numb score.g)]
      ['heat' (numb heat.g)]
      ['due' (numb due:go)]
      ['rank' (numb rank:go)]
      ['rollCost' (numb roll-cost:go)]
      ['packCost' (numb pack-cost:go)]
      ['pool' [%a (turn pool.g |=(i=item (pairs ~[['id' (numb id.i)] ['sym' s+sym.i] ['n' (numb n.i)]])))]]
      ['vanes' (ta vanes.g)]
      ['offer' (ta offer.g)]
      ['event' ?~(event.g ~ s+u.event.g)]
      ['clay' b+clay.g]
      ['end' ?~(end.g ~ s+u.end.g)]
      :-  'last'
      ?~  last.g  ~
      =*  l  u.last.g
      %-  pairs
      :~  :-  'cells'
          :-  %a
          %+  turn  cells.l
          |=  c=cell
          ?~  c  ~
          (pairs ~[['sym' s+sym.u.c] ['now' s+now.u.c] ['v' (numb v.u.c)] ['m' (numb m.u.c)] ['hit' b+hit.u.c]])
          ['lines' [%a (turn lines.l na)]]
          ['sum' (numb sum.l)]
          ['total' (numb total.l)]
          ['was' (numb was.l)]
          ['heat' (numb heat.l)]
          ['notes' [%a (turn notes.l |=(n=note [%a ~[s+kind.n (numb a.n) (numb b.n)]]))]]
          ['crack' b+crack.l]
      ==
  ==
--
