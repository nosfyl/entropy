::  entropy: a slot-machine roguelike. the ship runs the game; the page draws it
::
::    serves a web ui at /apps/entropy and a small json api, owner only:
::
::      GET   /apps/entropy/api/state    both runs, today's number, past runs
::      POST  /apps/entropy/api/new      {mode: "free"}   drop the open run, start another
::      POST  /apps/entropy/api/act      {mode, a, i?}    one move
::      POST  /apps/entropy/api/replay   {seed, moves}    play a list of moves from a seed
::
::      POST  /apps/entropy/api/show     {on}             be on the board, or not
::
::    the daily run has the same seed on every ship, and one go a day. the seed comes
::    from the host (~nosfyl), and so does the board: a finished daily is sent there as
::    its moves, and the host plays them itself to find the score.
::
::    from the host's dojo, take a ship's scores off:  :entropy [%forget ~sampel-palnet]
::    for development, any ship can be the host:       :entropy [%host ~nec]
::
/-  *entropy
/+  default-agent, dbug, server, fresh, rules=entropy
|%
+$  versioned-state  $%(state-0 state-1)
+$  state-0
  $:  %0
      daily=(unit run)
      free=(unit run)
      past=(list past)
  ==
::  daily: the last daily run begun, finished or not
::  past:  newest first
::  show:  is our name on the board? %ask: not said yet, so nothing is sent
::  sent:  what became of our last score
::  feed:  what the host told us
::  hub:   only used by the host. days: each day's seed
+$  state-1
  $:  %1
      daily=(unit run)
      free=(unit run)
      past=(list past)
      host=ship
      show=?(%ask %on %off)
      sent=(unit [day=@ud how=?(%wait %in %no)])
      feed=[today=(unit today) boards=(map @ud [total=@ud rows=(list row)]) best=(list row)]
      hub=[days=(map @ud today) boards=(map @ud (list row)) best=(map ship row) hidden=(set ship) timer=(unit @da)]
  ==
+$  card  card:agent:gall
++  keep      500
++  top       100    ::  rows sent
++  days-out  14     ::  boards sent
++  late      7      ::  days a score may arrive after its own
--
::
%-  agent:dbug
=|  state-1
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
  =.  state  state(host ~nosfyl, show %ask)
  =^  cards  state  begin-feed:hc
  [[[%pass /eyre/connect %arvo %e %connect [~ /apps/entropy] dap.bowl] cards] this]
++  on-save  !>(state)
++  on-load
  |=  =vase
  ^-  (quip card _this)
  =/  old  !<(versioned-state vase)
  =.  state
    ?-  -.old
      %1  old
      ::  dailies from before the board had seeds of their own
      %0  =|(new=state-1 new(free free.old, past past.old, host ~nosfyl, show %ask))
    ==
  =^  cards  state  begin-feed:hc
  [cards this]
::
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?+    mark  (on-poke:def mark vase)
      %handle-http-request
    =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
    =^  cards  state  (handle:hc eyre-id req)
    [cards this]
  ::
      %entropy-ask
    =^  cards  state  (take-ask:hc !<(ask vase))
    [cards this]
  ::
      %noun
    ?>  =(our src):bowl
    =+  !<(cmd=$%([%host who=ship] [%forget who=ship]) vase)
    ?:  ?=(%forget -.cmd)
      =^(cards state (forget:hc who.cmd) [cards this])
    =/  bye=card  [%pass /feed %agent [host %entropy] %leave ~]
    =.  state  state(host who.cmd, feed [~ ~ ~], sent ~, daily ~, show %ask)
    =^  cards  state  open-feed:hc
    [[bye cards] this]
  ==
::
++  on-watch
  |=  =path
  ^-  (quip card _this)
  ?:  ?=([%http-response @ ~] path)  `this
  ?.  ?=([%v1 %daily ~] path)  (on-watch:def path)
  ?>  =(our.bowl host)
  =^  cards  state  new-day:hc
  ::  new-day may have told everyone already; this one gets it all
  :_  this
  (weld cards (turn everything:hc |=(t=tell `card`[%give %fact ~ %entropy-tell !>(t)])))
::
++  on-agent
  |=  [=wire =sign:agent:gall]
  ^-  (quip card _this)
  ?+    wire  (on-agent:def wire sign)
      [%feed ~]
    ?-    -.sign
        %poke-ack   `this
        %watch-ack  ?~(p.sign `this [~[retry:hc] this])
        %kick       =^(cards state open-feed:hc [cards this])
        %fact
      ?.  =(src.bowl host)  `this
      ?.  ?=(%entropy-tell p.cage.sign)  `this
      `this(feed (take-tell:hc !<(tell q.cage.sign)))
    ==
  ::
      [%score @ ~]
    ?.  ?=(%poke-ack -.sign)  `this
    =/  day  (slav %ud i.t.wire)
    ?.  ?&(?=(^ sent) =(day day.u.sent))  `this
    `this(sent `[day ?~(p.sign %in %no)])
  ::
      [%show ~]  `this
  ==
::
++  on-arvo
  |=  [=wire =sign-arvo]
  ^-  (quip card _this)
  ?+    wire  (on-arvo:def wire sign-arvo)
      [%eyre %connect ~]
    ?>  ?=([%eyre %bound *] sign-arvo)
    ~?  !accepted.sign-arvo  [dap.bowl %eyre-bind-failed binding.sign-arvo]
    `this
  ::
      [%retry ~]
    ?:  (~(has by wex.bowl) [/feed host %entropy])  `this
    =^(cards state open-feed:hc [cards this])
  ::
      [%midnight ~]
    =.  timer.hub  ~
    =^(cards state new-day:hc [cards this])
  ==
::
++  on-peek   on-peek:def
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
::
|_  =bowl:gall
::  days since 2026, by UTC
++  today  `@ud`(div (sub now.bowl ~2026.1.1) ~d1)
++  begin
  |=  [seed=@ud day=(unit @ud)]
  ^-  run
  [seed day now.bowl ~ (new:rules seed)]
::
::  what we hear from the host
::
++  retry  `card`[%pass /retry %arvo %b %wait (add now.bowl ~m5)]
++  open-feed
  ^-  (quip card state-1)
  [[%pass /feed %agent [host %entropy] %watch /v1/daily]~ state]
++  begin-feed
  ^-  (quip card state-1)
  =^  a  state  ?:((~(has by wex.bowl) [/feed host %entropy]) `state open-feed)
  =^  b  state  ?.(=(our.bowl host) `state new-day)
  [(weld a b) state]
++  take-tell
  |=  t=tell
  ^+  feed
  ?-    -.t
      %day    feed(today `today.t)
      %best   feed(best rows.t)
      %board
    =/  bs  (~(put by boards.feed) day.t [total.t rows.t])
    feed(boards (malt (skim ~(tap by bs) |=([d=@ud *] (gth (add d days-out) day.t)))))
  ==
::  +send: our finished daily, if we want it seen and it hasn't gone
++  send
  ^-  (quip card state-1)
  ?.  =(%on show)  `state
  ?~  daily  `state
  =/  r  u.daily
  ?~  day.r  `state
  ?.  =(%over phase.game.r)  `state
  ?:  ?&(?=(^ sent) =(u.day.r day.u.sent) !=(%no how.u.sent))  `state
  :_  state(sent `[u.day.r %wait])
  =/  =ask  [%score u.day.r version:rules (flop moves.r)]
  [%pass /score/(scot %ud u.day.r) %agent [host %entropy] %poke %entropy-ask !>(ask)]~
::
::  the host's side
::
++  fact  |=(t=tell `card`[%give %fact ~[/v1/daily] %entropy-tell !>(t)])
++  midnight  (add ~2026.1.1 (mul ~d1 +(today)))
::  +new-day: pick today's seed if there isn't one, and wait for tomorrow
++  new-day
  ^-  (quip card state-1)
  =/  tick=(list card)
    ?:  ?&(?=(^ timer.hub) (gth u.timer.hub now.bowl))  ~
    [%pass /midnight %arvo %b %wait midnight]~
  =?  timer.hub  ?=(^ tick)  `midnight
  ?:  (~(has by days.hub) today)  [tick state]
  =/  =^today  [today (end [0 52] (shax (jam [%daily today eny.bowl]))) version:rules]
  =.  days.hub  (~(put by days.hub) day.today today)
  [(snoc tick (fact [%day today])) state]
++  visible  |=(l=(list row) (skip l |=(r=row (~(has in hidden.hub) who.r))))
++  board-of
  |=  d=@ud
  ^-  tell
  =/  l  (visible (~(gut by boards.hub) d ~))
  [%board d (lent l) (scag top l)]
++  best-of
  ^-  tell
  [%best (scag top (visible (sort ~(val by best.hub) before)))]
++  everything
  ^-  (list tell)
  =/  ds  (skim ~(tap in ~(key by boards.hub)) |=(d=@ud (gth (add d days-out) today)))
  :-  best-of
  %+  weld  (turn ds board-of)
  ^-  (list tell)
  =/  t  (~(get by days.hub) today)
  ?~(t ~ [%day u.t]~)
::  higher first; of two equal scores, the earlier
++  before
  |=  [a=row b=row]
  ?:(=(score.a score.b) (lth at.a at.b) (gth score.a score.b))
++  forget
  |=  who=ship
  ^-  (quip card state-1)
  =.  boards.hub  (~(run by boards.hub) |=(l=(list row) (skip l |=(r=row =(who who.r)))))
  =.  best.hub    (~(del by best.hub) who)
  [(turn (skip everything |=(t=tell ?=(%day -.t))) fact) state]
++  take-ask
  |=  =ask
  ^-  (quip card state-1)
  ?>  =(our.bowl host)
  ?-    -.ask
      ?(%hide %show)
    =.  hidden.hub  ?:(?=(%hide -.ask) (~(put in hidden.hub) src.bowl) (~(del in hidden.hub) src.bowl))
    [(turn (skip everything |=(t=tell ?=(%day -.t))) fact) state]
  ::
      %score
    ::  moons and comets are free to make, so they'd be extra tries
    ?>  |(=(our src):bowl (lte (met 3 src.bowl) 4))
    ?>  (lte day.ask today)
    ?>  (lte today (add day.ask late))
    =/  day  (~(got by days.hub) day.ask)
    ?>  &(=(ver.day ver.ask) =(ver.day version:rules))
    ?>  (lte (lent moves.ask) 1.000)
    =/  had  (~(gut by boards.hub) day.ask ~)
    ::  the first score counts
    ?:  (lien had |=(r=row =(src.bowl who.r)))  `state
    =/  g  (need (play:rules seed.day moves.ask))
    =/  =row  [src.bowl day.ask score.g cycle.g (need end.g) now.bowl]
    =.  boards.hub  (~(put by boards.hub) day.ask (sort [row had] before))
    =/  old  (~(get by best.hub) src.bowl)
    =/  new  |(?=(~ old) (gth score.row score.u.old))
    =?  best.hub  new  (~(put by best.hub) src.bowl row)
    :_  state
    [(fact (board-of day.ask)) ?.(new ~ [(fact best-of)]~)]
  ==
::
++  handle
  |=  [eyre-id=@ta req=inbound-request:eyre]
  ^-  (quip card state-1)
  =/  give
    |=  p=simple-payload:http
    (give-simple-payload:app:server eyre-id (~(send fresh bowl req) p))
  =/  rl    (parse-request-line:server url.request.req)
  =/  site=(list @t)  ?.(?=([%apps %entropy *] site.rl) ~ t.t.site.rl)
  =?  site  ?=([%$ ~] site)  ~  ::  /apps/entropy/ is the front page too (Glurff asks for it)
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
        [[%chat ~] [~ %js]]       /web/chat/js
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
      ?.  can-begin  [(give (fail 409 'no daily yet')) state]
      =/  t  (need today.feed)
      =.  daily  `(begin seed.t `day.t)
      [(give (json-response:gen:server state-json)) state]
    =.  free  `(begin (end [0 52] eny.bowl) ~)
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
    =^  cards  state  ?.(daily-mode `state send)
    [(weld cards (give (json-response:gen:server (run-json u.r)))) state]
  ::
      %show
    =/  on  =([~ %b &] (~(get by p.u.jon) 'on'))
    =/  was  show
    =.  show  ?:(on %on %off)
    =/  tell-host=(list card)
      ?:  |(=(was show) &(=(%ask was) on))  ~
      =/  =ask  ?:(on [%show ~] [%hide ~])
      [%pass /show %agent [host %entropy] %poke %entropy-ask !>(ask)]~
    =^  cards  state  send
    [:(weld tell-host cards (give (json-response:gen:server state-json))) state]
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
++  can-begin  ?&(?=(^ today.feed) =(today day.u.today.feed) =(version:rules ver.u.today.feed))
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
::  +pals: out, the ships we've added in %pals; in, the ones who added us. ~ if it isn't here
++  pals
  ^-  (unit [out=(set ship) in=(set ship)])
  =/  bas=path  /(scot %p our.bowl)/pals/(scot %da now.bowl)
  ?.  .^(? %gu (snoc bas %$))  ~
  =/  r
    %-  mule  |.
    :-  .^((set ship) %gx (weld bas /targets/noun))
    .^((set ship) %gx (weld bas /leeches/noun))
  ?:(?=(%| -.r) ~ `p.r)
++  state-json
  ^-  json
  =,  enjs:format
  %-  pairs
  :~  ['ship' s+(scot %p our.bowl)]
      ['day' (numb today)]
      ['left' (numb (div (sub ~d1 (mod (sub now.bowl ~2026.1.1) ~d1)) ~s1))]
      ['daily' ?~(daily ~ (run-json u.daily))]
      ['host' s+(scot %p host)]
      =/  ps  pals
      :-  'pals'
      ?~  ps  ~
      %-  pairs
      %+  turn  ~(tap in (~(uni in out.u.ps) in.u.ps))
      |=  p=@p
      :-  (scot %p p)
      s+?.((~(has in out.u.ps) p) 'leech' ?:((~(has in in.u.ps) p) 'mutual' 'requested'))
      ['show' s+show]
      ['ranked' b+|(=(our.bowl host) (lte (met 3 our.bowl) 4))]
      ::  why: is there a daily to begin, and if not, what's in the way?
      :-  'ready'
      :-  %s
      ?~  today.feed  'wait'
      ?.  =(version:rules ver.u.today.feed)  'update'
      ?.  =(today day.u.today.feed)  'wait'
      'yes'
      ['sent' ?~(sent ~ (pairs ~[['day' (numb day.u.sent)] ['how' s+how.u.sent]]))]
      :-  'boards'
      :-  %a
      %+  turn  (sort ~(tap by boards.feed) |=([a=[d=@ud *] b=[d=@ud *]] (gth d.a d.b)))
      |=  [d=@ud total=@ud rows=(list row)]
      (pairs ~[['day' (numb d)] ['total' (numb total)] ['rows' [%a (turn rows row-json)]]])
      ['best' [%a (turn best.feed row-json)]]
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
++  row-json
  |=  r=row
  ^-  json
  =,  enjs:format
  (pairs ~[['who' s+(scot %p who.r)] ['day' (numb day.r)] ['score' (numb score.r)] ['cycle' (numb cycle.r)] ['end' s+end.r]])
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
