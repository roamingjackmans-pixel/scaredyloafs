// The story of the long winter: short, skippable scenes between levels, village chatter after runs, and a warm little
// reveal at the end of each region. Every scene can be reread in the Field Journal.
import type { ChatterDef, SceneDef } from './types';

const n = (text: string) => ({ who: '', text });

export const SCENES: SceneDef[] = [
  {
    id: 'intro', title: 'A Very Long Winter', bg: 'village',
    lines: [
      n('Spring was weeks late. Snow still sat on the mountain, and the forest was very quiet.'),
      { who: 'Rascal', face: 'raccoon', text: 'Something big is coming down the path. Something big and... sniffy.' },
      { who: 'Sunny', face: 'quokka', text: 'They must be so hungry. Our pantry is full, but it\'s for everyone!' },
      { who: 'Biscuit', face: 'puppy', text: 'We\'re too small to say no to a bear!' },
      { who: 'Rascal', face: 'raccoon', text: 'Then we\'ll just have to look BIG. Everybody up on my shoulders!' },
    ],
  },
  { id: 'bramble', title: 'Bramble', bg: 'village', lines: [
    n('The next morning, a big brown bear was sitting by the gate, looking at her paws.'),
    { who: 'Bramble', face: 'bramble', text: 'Sorry about all that. I woke up three weeks early and I haven\'t had a proper breakfast since.' },
    { who: 'Sunny', face: 'quokka', text: 'Would you like a honey bun?' },
    { who: 'Bramble', face: 'bramble', text: '...Would I ever. Maybe I could sell a few, too? I make a very good bun.' },
    n('Bramble opened a honey stand by the gate. Everybody agreed the buns were very good.'),
  ] },
  { id: 'puddles', title: 'Puddles', bg: 'meadow', lines: [
    n('It rained all night. In the morning the path split around the old oak, and both sides were full of puddles.'),
    { who: 'Clover', face: 'bunny', text: 'Boars hate getting their trotters wet. That should slow them down.' },
    { who: 'Spud', face: 'hedgehog', text: 'I also hate getting my trotters wet. I don\'t even have trotters.' },
  ] },
  { id: 'truffle', title: 'Truffle', bg: 'village', lines: [
    { who: 'Truffle', face: 'truffle', text: 'I wasn\'t going to EAT the pantry. Just... look at it. Closely. With my mouth.' },
    { who: 'Biscuit', face: 'puppy', text: 'You can stay if you show us how to roll in mud.' },
    n('Truffle dug a mud spa by the pond. It was a great success with the piglets, later.'),
  ] },
  { id: 'windy', title: 'Windy Hill', bg: 'meadow', lines: [
    n('Up on Windy Hill the breeze carried every sound for miles.'),
    { who: 'Biscuit', face: 'puppy', text: 'If I bark up here, they\'ll hear me in the next valley!' },
    { who: 'Rascal', face: 'raccoon', text: 'If I throw a pie up here, it might land in the next valley.' },
  ] },
  { id: 'olddig', title: 'Old Dig', bg: 'village', lines: [
    { who: 'Old Dig', face: 'olddig', text: 'Hm. Hm. I came up the wrong tunnel. Again.' },
    { who: 'Clover', face: 'bunny', text: 'Do you know where the winter went wrong?' },
    { who: 'Old Dig', face: 'olddig', text: 'Under the meadow it\'s still cold as a stone. The cold comes from the mountain. It always has.' },
    n('Old Dig moved into the hill and filled a burrow with books. The schoolhouse borrowed most of them.'),
  ] },
  { id: 'hives', title: 'The Orchard', bg: 'meadow', lines: [
    n('The apple orchard hummed with bees.'),
    { who: 'Sunny', face: 'quokka', text: 'The bees say any friend of ours is a friend of theirs. And that bears are not their friends.' },
    { who: 'Spud', face: 'hedgehog', text: 'If I puff up next to a hive, will they all buzz at once?' },
  ] },
  { id: 'marigold', title: 'Marigold', bg: 'village', lines: [
    { who: 'Marigold', face: 'marigold', text: 'The bees told me you were kind. They don\'t say that about anybody.' },
    { who: 'Marigold', face: 'marigold', text: 'Let me throw you a picnic. A big one. I\'m very good at picnics.' },
    n('The picnic lasted until sundown. Marigold built a pavilion so there could be another one tomorrow.'),
  ] },
  { id: 'tallgrass', title: 'Tall Grass', bg: 'meadow', lines: [
    n('Beyond the orchard the grass grew taller than a bear\'s ears.'),
    { who: 'Clover', face: 'bunny', text: 'I can\'t see a thing. Things are moving in there.' },
    { who: 'Sandy', face: 'fennec', text: 'I can hear them, though. Ears up, everybody.' },
  ] },
  { id: 'hickory', title: 'Hickory', bg: 'village', lines: [
    { who: 'Hickory', face: 'hickory', text: 'Nine years undefeated at the hill race. And then you lot.' },
    { who: 'Biscuit', face: 'puppy', text: 'Want to race again tomorrow?' },
    { who: 'Hickory', face: 'hickory', text: '...Yes. Yes I do. I\'ll bring snacks.' },
  ] },
  { id: 'twovillages', title: 'Two Villages', bg: 'meadow', lines: [
    n('Over the hill was a second little village, and its pantry was nearly empty.'),
    { who: 'Rascal', face: 'raccoon', text: 'We share pantries now. Everybody\'s snacks are everybody\'s.' },
    { who: 'Bramble', face: 'bramble', text: 'Grandpa Ursa is awake. He\'s the oldest bear there is. And the hungriest.' },
  ] },
  { id: 'ursa', title: 'Grandpa Ursa', bg: 'village', lines: [
    { who: 'Grandpa Ursa', face: 'ursa', text: 'A hundred winters I\'ve seen. This one is the longest by far.' },
    { who: 'Grandpa Ursa', face: 'ursa', text: 'The snow hasn\'t left the mountain. The bamboo folk, beyond the mist, will know why.' },
    n('Grandpa Ursa dug a den big enough for the whole village to nap in. It was used immediately.'),
  ] },
  { id: 'meadow-finale', title: 'The Meadow Rests', bg: 'village', lines: [
    n('The meadow was quiet. The bears had full bellies, the boars had a mud spa, and somebody was snoring in the den.'),
    { who: 'Sunny', face: 'quokka', text: 'We did it. Everyone\'s fed, and everyone\'s friends.' },
    { who: 'Rascal', face: 'raccoon', text: 'Tomorrow, the bamboo grove. Tonight, a nap.' },
    n('It was a very good place to stop for a while.'),
  ] },
  { id: 'mist', title: 'Misty Steps', bg: 'bamboo', lines: [
    n('The bamboo grove was soft and grey with mist. Paper lanterns swung in the trees.'),
    { who: 'Clover', face: 'bunny', text: 'My shadow\'s gone all small and blurry.' },
    { who: 'Miso', face: 'cat', text: 'Something big and stripy is watching us. I can feel it in my whiskers.' },
  ] },
  { id: 'saffron', title: 'Saffron', bg: 'village', lines: [
    { who: 'Saffron', face: 'saffron', text: 'I wasn\'t sneaking. I was being shy. There\'s a difference.' },
    { who: 'Sunny', face: 'quokka', text: 'You can be shy here. We don\'t mind.' },
    n('Saffron hung lanterns all around the village, so she would always have somewhere soft to hide.'),
  ] },
  { id: 'lanterns', title: 'Lantern Night', bg: 'bamboo', lines: [
    n('Night came early in the grove. Every lantern threw shadows out like the spokes of a wheel.'),
    { who: 'Maple', face: 'redpanda', text: 'Look how big my shadow is if I stand by a lantern! Arms up!' },
  ] },
  { id: 'tuft', title: 'Tuft', bg: 'village', lines: [
    { who: 'Tuft', face: 'tuft', text: 'Sorry, sorry. I pounce on things. It\'s not personal. I pounced on a leaf this morning.' },
    { who: 'Noodle', face: 'cat', text: 'I understand completely.' },
    n('Tuft built a climbing frame in the square. It was immediately full of cats.'),
  ] },
  { id: 'bamboo', title: 'Growing Bamboo', bg: 'bamboo', lines: [
    n('In the heart of the grove the bamboo grew so fast you could hear it creak.'),
    { who: 'Spud', face: 'hedgehog', text: 'The path was here a minute ago. Now it\'s over there.' },
    { who: 'Rascal', face: 'raccoon', text: 'Then we watch which way it grows, and build on both sides.' },
  ] },
  { id: 'mist-friend', title: 'Mist', bg: 'village', lines: [
    { who: 'Mist', face: 'mist', text: 'I was dreaming about clouds and I sleep-walked all the way to your pantry.' },
    n('Mist moved into a treehouse above the square and dreamed about clouds there instead.'),
  ] },
  { id: 'stream', title: 'Stream Crossing', bg: 'bamboo', lines: [
    n('A clear, cold stream wound through the grove, under little wooden bridges.'),
    { who: 'Kelp', face: 'otter', text: 'Finally, somewhere with proper water. Lily pads, everyone!' },
  ] },
  { id: 'kumo', title: 'Kumo', bg: 'village', lines: [
    { who: 'Kumo', face: 'kumo', text: 'Have you tried swimming in the morning? It\'s wonderful. Bracing.' },
    { who: 'Kelp', face: 'otter', text: 'Finally. Someone who understands.' },
    n('Kumo opened a tea house by the stream, with cushions and very hot baths.'),
  ] },
  { id: 'tigergrass', title: 'Tiger Grass', bg: 'bamboo', lines: [
    n('The grass at the edge of the grove was tall, and the mist was thick, and the tigers loved it.'),
    { who: 'Hoot', face: 'owlet', text: 'Who? Who\'s in there? Ah, I see you. I see everything.' },
  ] },
  { id: 'juniper', title: 'Juniper', bg: 'village', lines: [
    { who: 'Juniper', face: 'juniper', text: 'The moon hasn\'t been full since the winter began. I\'ve had nothing to dance to.' },
    { who: 'Biscuit', face: 'puppy', text: 'We could sing! We\'re very loud!' },
    n('Juniper built a stage, and every evening there was a concert. It was, as promised, very loud.'),
  ] },
  { id: 'pagoda', title: 'The Old Pagoda', bg: 'bamboo', lines: [
    n('At the top of the grove stood an old pagoda, hung with a hundred lanterns.'),
    { who: 'Saffron', face: 'saffron', text: 'Grandmother Kaya lives there. She knows everything about the mountain.' },
  ] },
  { id: 'kaya', title: 'Grandmother Kaya', bg: 'village', lines: [
    { who: 'Grandmother Kaya', face: 'kaya', text: 'You scare very kindly, little ones. I haven\'t laughed like that in years.' },
    { who: 'Grandmother Kaya', face: 'kaya', text: 'The winter won\'t leave because Old Winter won\'t sleep. Old Winter lives at the top of the pinewood.' },
    n('Kaya built a pagoda by the village pond, and took a long nap in the sun beside it.'),
  ] },
  { id: 'bamboo-finale', title: 'The Grove Rests', bg: 'village', lines: [
    n('The mist lifted. The tigers sunbathed, the lynxes pounced on leaves, and the lanterns glowed all night.'),
    { who: 'Maple', face: 'redpanda', text: 'Old Winter. It sounds very cold and very big.' },
    { who: 'Sunny', face: 'quokka', text: 'It sounds lonely, too.' },
    n('Everyone agreed to think about it after a nap. It was a very good place to stop for a while.'),
  ] },
  { id: 'snow', title: 'First Snow', bg: 'pinewood', lines: [
    n('The pinewood was deep in snow. Every step was slow and crunchy.'),
    { who: 'Bao', face: 'babypanda', text: 'I fell over. I fell over again. This is the best place ever.' },
    n('Far off, something howled.'),
  ] },
  { id: 'howl', title: 'Howl', bg: 'village', lines: [
    { who: 'Howl', face: 'howl', text: 'I wasn\'t howling at you. I was howling WITH you. Nobody ever howls back.' },
    { who: 'Biscuit', face: 'puppy', text: 'Awooo!' },
    { who: 'Howl', face: 'howl', text: '...That was beautiful. Can I lead the night watch? I\'m up all night anyway.' },
  ] },
  { id: 'pond', title: 'Frozen Pond', bg: 'pinewood', lines: [
    n('The path crossed a frozen pond, smooth as glass.'),
    { who: 'Rascal', face: 'raccoon', text: 'Anything that walks on that is going to slide right past us. Fast.' },
  ] },
  { id: 'grit', title: 'Grit', bg: 'village', lines: [
    { who: 'Grit', face: 'grit', text: 'Fine. FINE. You win. I\'m staying, but only because I like your woodpile.' },
    n('Grit chopped wood all winter and pretended not to enjoy the hugs.'),
  ] },
  { id: 'slope', title: 'Snowball Slope', bg: 'pinewood', lines: [
    n('A long, steep slope. Anything that turned and ran went rolling.'),
    { who: 'Spud', face: 'hedgehog', text: 'They roll into snowballs! And the snowballs roll into everybody else!' },
  ] },
  { id: 'puff', title: 'Puff', bg: 'village', lines: [
    { who: 'Puff', face: 'puff', text: 'I brought presents. I always bring presents. It\'s a snow leopard thing.' },
    n('Puff built a snow fort, and the snowball fights went on for days.'),
  ] },
  { id: 'blizzard', title: 'Blizzard Pass', bg: 'pinewood', lines: [
    n('The wind came through the pass in great white gusts.'),
    { who: 'Clover', face: 'bunny', text: 'When the snow blows, my shadow goes thin. Build tall, everyone, and build close.' },
  ] },
  { id: 'frost', title: 'Frost', bg: 'village', lines: [
    { who: 'Frost', face: 'frost', text: 'My snowballs are just for fun, I promise. Want to see a really big one?' },
    n('Frost flooded the square and froze it into an ice rink. Everybody fell over. Everybody laughed.'),
  ] },
  { id: 'moonlit', title: 'Moonlit Pines', bg: 'pinewood', lines: [
    n('A clear, cold night. The moon was almost full, and the lanterns were lit.'),
    { who: 'Howl', face: 'howl', text: 'Luna\'s pack is singing tonight. She\'s the moon wolf. She\'s never met anyone she didn\'t like.' },
  ] },
  { id: 'luna', title: 'Luna', bg: 'village', lines: [
    { who: 'Luna', face: 'luna', text: 'Do you know the stars? That one is the Sleeping Bear. That one is the Little Pie.' },
    { who: 'Rascal', face: 'raccoon', text: 'There\'s a star called the Little Pie?' },
    { who: 'Luna', face: 'luna', text: 'There is now.' },
  ] },
  { id: 'heart', title: 'Winter\'s Heart', bg: 'pinewood', lines: [
    n('At the top of the pinewood the wind never stopped and the snow never melted.'),
    n('Something enormous sat alone in the middle of it all.'),
    { who: 'Sunny', face: 'quokka', text: 'That\'s Old Winter. Everybody up. Let\'s look as big as we\'ve ever looked.' },
  ] },
  { id: 'oldwinter', title: 'Old Winter', bg: 'village', lines: [
    { who: 'Old Winter', face: 'oldwinter', text: 'Every year I fall asleep, and spring comes, and I wake up alone.' },
    { who: 'Old Winter', face: 'oldwinter', text: 'This year I didn\'t want to sleep. I\'m sorry. I didn\'t mean for it to be so long.' },
    { who: 'Sunny', face: 'quokka', text: 'You don\'t have to be alone. Come and nap in our village. We\'ll be there when you wake up.' },
    n('Old Winter yawned an enormous yawn. Somewhere, very quietly, the snow began to melt.'),
  ] },
  { id: 'pinewood-finale', title: 'Spring', bg: 'village', lines: [
    n('Spring came all at once. The snow ran down the mountain in a hundred little streams.'),
    n('In the village, the biggest bear in the world was asleep in a garden, with a hedgehog on his nose.'),
    { who: 'Rascal', face: 'raccoon', text: 'Everyone\'s fed. Everyone\'s friends. Everyone\'s napping.' },
    { who: 'Sunny', face: 'quokka', text: 'There\'s a whole world past the mountains, you know. Tide pools. Deserts. Orchards.' },
    n('But that was for another day. For now, it was a very good place to stop.'),
  ] },
];


export const SCENE_BY_ID: Record<string, SceneDef> = Object.fromEntries(SCENES.map((s) => [s.id, s]));

/** Village chatter: one line after a run, picked from those whose conditions hold (failed runs advance it too). */
export const CHATTER: ChatterDef[] = [
  { who: 'Rascal', face: 'raccoon', text: 'I\'ve been practising my pie arm. Watch this. Actually, don\'t, I dropped it.' },
  { who: 'Sunny', face: 'quokka', text: 'Every predator we scare off goes home and has a nice nap. I checked.' },
  { who: 'Biscuit', face: 'puppy', text: 'I barked at a leaf today. It left. I\'m very scary.' },
  { who: 'Clover', face: 'bunny', text: 'If I stand right where the sun comes over the hill, my ear shadows reach the path.' },
  { who: 'Spud', face: 'hedgehog', text: 'I curled up so hard I rolled down the hill. Nobody saw. Please don\'t tell anyone.' },
  { who: 'Rascal', face: 'raccoon', text: 'Stacking tip: whoever\'s on top decides how the stack scares. Whoever\'s at the bottom holds it up.' },
  { who: 'Sunny', face: 'quokka', text: 'Stacks standing next to each other feel braver. I feel braver next to you!' },
  { who: 'Biscuit', face: 'puppy', text: 'When one runs away, it bumps into all the others! Bowling! But with bears!' },
  { who: 'Clover', face: 'bunny', text: 'Two of the same, on top, at the same level, squish into one bigger one. It tickles.' },
  { after: 'l1', who: 'Miso', face: 'cat', text: 'I sat on top of a puppy today. He didn\'t mind. Neither did I.' },
  { after: 'l1', who: 'Bramble', face: 'bramble', text: 'Honey buns, fresh from the oven! Well. Fresh from the bees.' },
  { after: 'l2', who: 'Kelp', face: 'otter', text: 'Shells are better than pies. Don\'t tell Rascal I said so.' },
  { after: 'l2', who: 'Truffle', face: 'truffle', text: 'The mud spa is open. Bring a towel. Actually, don\'t, it\'s more fun without.' },
  { after: 'l3', who: 'Maple', face: 'redpanda', text: 'Arms up! Arms up! Okay, arms down, they\'re tired.' },
  { after: 'l3', who: 'Old Dig', face: 'olddig', text: 'I found a book about shadows in my burrow. Longer in the evening, shorter at noon. Fascinating.' },
  { after: 'l4', who: 'Sandy', face: 'fennec', text: 'I can hear a badger digging three fields away. It\'s very annoying.' },
  { after: 'l4', who: 'Marigold', face: 'marigold', text: 'The bees and I are planning another picnic. You\'re all invited. Always.' },
  { after: 'l5', who: 'Bao', face: 'babypanda', text: 'I fell off the top of the stack. Then I fell off the bottom. Somehow.' },
  { after: 'l5', who: 'Hickory', face: 'hickory', text: 'Rematch at the hill race tomorrow. I\'ve been training.' },
  { after: 'l6', who: 'Chip', face: 'chipmunk', text: 'Forty acorns. In my cheeks. Right now. Don\'t make me laugh.' },
  { after: 'l6', who: 'Grandpa Ursa', face: 'ursa', text: 'Lovely den. Lovely nap. I may stay here until next spring.' },
  { after: 'l7', who: 'Puddles', face: 'duckling', text: 'Quack! That\'s it. That\'s the whole message.' },
  { after: 'l7', who: 'Saffron', face: 'saffron', text: 'I put a lantern behind every house. Just in case anybody needs a hiding spot.' },
  { after: 'l8', who: 'Hoot', face: 'owlet', text: 'Who? Who? Oh, it\'s you. Hello. Who?' },
  { after: 'l8', who: 'Tuft', face: 'tuft', text: 'I pounced on my own shadow again. It got away.' },
  { after: 'l9', who: 'Zip', face: 'ferret', text: 'Dook dook dook dook dook. (That means hello.)' },
  { after: 'l10', who: 'Cotton', face: 'lamb', text: 'I got lost in a snowdrift but it was just a cloud. Or a bigger lamb.' },
  { after: 'l10', who: 'Kumo', face: 'kumo', text: 'The tea is hot and the bath is hotter. Come in, come in.' },
  { after: 'l11', who: 'Peanut', face: 'hamster', text: 'I fit a whole muffin in. I can\'t talk right now. Mmf.' },
  { after: 'l11', who: 'Juniper', face: 'juniper', text: 'Concert tonight! Please bring earmuffs for the puppies\' sake. And ours.' },
  { after: 'l12', who: 'Pudding', face: 'piglet', text: 'SQUEEEE! Sorry. Good morning.' },
  { after: 'l12', who: 'Grandmother Kaya', face: 'kaya', text: 'Sun on my back, friends all around. This is what being old is for.' },
  { after: 'l13', who: 'Yuzu', face: 'capybara', text: 'Everybody can sit on me. I don\'t mind. I\'m a bench now.' },
  { after: 'l13', who: 'Howl', face: 'howl', text: 'All quiet on the night watch. I sang a little. Just a little.' },
  { after: 'l14', who: 'Grit', face: 'grit', text: 'I didn\'t smile. That was a grimace. Stop looking.' },
  { after: 'l15', who: 'Puff', face: 'puff', text: 'Present for you! It\'s a snowball. It\'s a very nice snowball.' },
  { after: 'l16', who: 'Frost', face: 'frost', text: 'Ice rink\'s open. Mind the hedgehogs, they spin.' },
  { after: 'l17', who: 'Luna', face: 'luna', text: 'The Little Pie is very bright tonight.' },
  { after: 'l18', who: 'Old Winter', face: 'oldwinter', text: 'Mm. Lovely garden. Lovely friends. Five more minutes.' },
];
