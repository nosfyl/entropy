::  a run of %entropy is its seed and the moves made: the rest follows from them
::
|%
+$  item  [id=@ud sym=@tas n=@ud]
+$  move
  $%  [%exec ~]
      [%pick i=@ud]
      [%skip ~]
      [%roll ~]
      [%pack i=@ud]
      [%vane i=@ud]
      [%yes ~]
      [%no ~]
  ==
+$  note  [kind=@tas a=@ud b=@ud]
::  sym: as drawn, now: what it became, v: what it paid, m: its multiplier
+$  cell  (unit [sym=@tas now=@tas v=@ud m=@ud hit=?])
+$  spin
  $:  cells=(list cell)
      lines=(list (list @ud))
      sum=@ud
      total=@ud
      was=@ud
      heat=@ud
      notes=(list note)
      crack=?
  ==
+$  phase  ?(%run %offer %vane %event %over)
+$  ending  ?(%heat %short %won)
+$  game
  $:  rng=@ud
      =phase
      cycle=@ud
      spins=@ud
      energy=@ud
      score=@ud
      heat=@ud
      next=@ud
      pool=(list item)
      vanes=(list @tas)
      offer=(list @tas)
      event=(unit @tas)
      rolls=@ud
      packs=@ud
      clay=?
      last=(unit spin)
      end=(unit ending)
  ==
::  moves: newest first
+$  run   [seed=@ud day=(unit @ud) began=@da moves=(list move) =game]
+$  past  [seed=@ud day=(unit @ud) at=@da score=@ud cycle=@ud end=ending moves=(list move)]
::
::  the board. one ship, the host, picks each day's seed and keeps the scores
::
+$  today  [day=@ud seed=@ud ver=@ud]
+$  row    [who=ship day=@ud score=@ud cycle=@ud end=ending at=@da]
::  to the host. moves: oldest first
+$  ask
  $%  [%score day=@ud ver=@ud moves=(list move)]
      [%hide ~]
      [%show ~]
  ==
::  from the host, on /v1/daily. total: how many played; rows: the best of them
+$  tell
  $%  [%day =today]
      [%board day=@ud total=@ud rows=(list row)]
      [%best rows=(list row)]
  ==
--
