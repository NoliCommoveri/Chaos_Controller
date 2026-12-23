/* The starter questions for profiles, by topic, and the topics in page order. Each: [question, choices, ages, more].
   choices: two for this-or-that, more for pick from a list, 'scale' for 1 to 5, nothing for short text. ages: 11 for
   ages 11 and up, else everyone. more: ask, how the quiz words it when a profile's label is shorter; role, what the
   gift page and the meals list look for. The family's own questions and changes to these are records.
   Shared by the app and the prototype. Plan: docs/plan/05-profiles.md ("Quiz prompts") */
(() => {
  const CC = (globalThis.CC ||= {});
  const TOPICS = [['food', 'Food', 'fork'], ['fun', 'Fun & Games', 'game'], ['gifts', 'Gifts & Wishlist', 'gift'], ['sizes', 'Sizes', 'shirt'], ['school', 'School', 'school'], ['faith', 'Faith', 'bible'], ['now', 'Right Now', 'star']];
  const SETS = {
    food: [
      ['Favorite dinner', null, 0, { role: 'dinner' }], ['Pancakes or waffles?', ['Pancakes', 'Waffles']], ['Favorite breakfast'], ['Never serve me', null, 0, { ask: 'Food you never want served' }], ['Sweet or salty?', ['Sweet', 'Salty']],
      ['Favorite ice cream flavor', ['Vanilla', 'Chocolate', 'Strawberry', 'Mint chip', 'Cookie dough']], ['Favorite fruit', ['Strawberries', 'Apples', 'Grapes', 'Bananas', 'Watermelon', 'Mango']], ['How much do you like spicy food?', 'scale', 11],
      ['Favorite vegetable', ['Carrots', 'Broccoli', 'Corn', 'Green beans', 'Cucumbers']], ['Favorite restaurant'], ['Coffee or tea?', ['Coffee', 'Tea'], 11], ['Favorite snack'], ['Favorite pizza topping', ['Cheese only', 'Pepperoni', 'Sausage', 'Pineapple', 'Vegetables']],
      ['Cake or pie?', ['Cake', 'Pie']], ['Favorite cookie', ['Chocolate chip', 'Oatmeal', 'Sugar', 'Peanut butter', 'Snickerdoodle']], ['Favorite drink'], ['Crunchy or smooth peanut butter?', ['Crunchy', 'Smooth']], ['How much do you like cooking?', 'scale', 11],
    ],
    fun: [
      ['Summer or winter?', ['Summer', 'Winter']], ['Favorite color'], ['Beach or mountains?', ['Beach', 'Mountains']], ['Favorite board game', ['Ticket to Ride', 'Uno', 'Monopoly', 'Clue']], ['How much do you like camping?', 'scale'],
      ['Best family movie night snack', ['Popcorn', 'Pizza rolls', 'Candy', 'Nachos']], ['Dogs or cats?', ['Dogs', 'Cats']], ['Favorite animal'], ['Dinosaurs or trucks?', ['Dinosaurs', 'Trucks']], ['Favorite season', ['Spring', 'Summer', 'Fall', 'Winter']],
      ['Early bird or night owl?', ['Early bird', 'Night owl'], 11], ['Favorite holiday'], ['Princesses or animals?', ['Princesses', 'Animals']], ['Favorite sport to play', ['Soccer', 'Basketball', 'Swimming', 'Baseball', 'Biking']], ['Dream vacation', null, 11],
      ['Playground or pool?', ['Playground', 'Pool']], ['Favorite movie'], ['Movie at home or at the theater?', ['At home', 'At the theater']], ['How much do you like roller coasters?', 'scale', 11], ['Preferred superpower', ['Flying', 'Invisibility', 'Super strength', 'Super speed']],
      ['Indoors or outdoors?', ['Indoors', 'Outdoors']], ['Favorite way to spend a rainy day', ['Reading', 'Board games', 'A movie', 'Crafts', 'Baking']], ['How much do you like surprises?', 'scale'],
    ],
    gifts: [
      ['Wishlist', null, 0, { ask: 'Items on your wishlist', role: 'wish' }], ['Already has', null, 0, { ask: 'Items you already have', role: 'has' }], ['Something to do or something to keep?', ['Something to do', 'Something to keep'], 11], ['Favorite store'], ['Favorite gift ever received'],
      ['Books or games?', ['Books', 'Games']], ['Preferred gift card', null, 11], ['Favorite character'], ['Gold or silver?', ['Gold', 'Silver'], 11], ['Collections'], ['Favorite scent', ['Vanilla', 'Citrus', 'Floral', 'Woodsy', 'None'], 11],
      ['Crafts or building sets?', ['Crafts', 'Building sets']],
    ],
    sizes: [
      ['Shirt', null, 0, { ask: 'Shirt size' }], ['Shoe', null, 0, { ask: 'Shoe size' }], ['Pants', null, 0, { ask: 'Pants size' }], ['Jacket', null, 0, { ask: 'Jacket size' }], ['Pajamas', null, 0, { ask: 'Pajama size' }], ['Socks', null, 0, { ask: 'Sock size' }],
      ['Hat', null, 11, { ask: 'Hat size' }], ['Ring', null, 11, { ask: 'Ring size' }], ['Loose or fitted clothes?', ['Loose', 'Fitted'], 11],
    ],
    school: [
      ['Favorite subject', ['Art', 'Math', 'Science', 'Reading']], ['Favorite book'], ['Math or reading?', ['Math', 'Reading']], ['Career goal', null, 0, { ask: 'Career you would choose' }], ['How much do you like writing?', 'scale', 11],
      ['Favorite time in history', null, 11], ['Draw it or write about it?', ['Draw it', 'Write about it']], ['Study alone or together?', ['Alone', 'Together'], 11], ['Skill you want to learn'], ['How much do you like science experiments?', 'scale'],
      ['Favorite place to read', ['Bed', 'Couch', 'Outside', 'Desk']], ['Language you would like to speak', null, 11], ['Favorite field trip'], ['Music or art?', ['Music', 'Art']],
    ],
    faith: [
      ['Favorite Bible story'], ['Favorite hymn or worship song'], ['Old Testament or New Testament?', ['Old Testament', 'New Testament'], 11], ['Favorite Bible verse', null, 11], ['Favorite Sabbath activity', ['A walk outside', 'Visiting friends', 'Reading', 'Games', 'A nap']],
      ['Bible figure you would like to meet'], ['Favorite book of the Bible', null, 11], ['Sing or listen?', ['Sing', 'Listen']], ['Something you are thankful for'], ['How much do you like memorizing verses?', 'scale'], ['Favorite place to pray', null, 11],
      ['Noah or Jonah?', ['Noah', 'Jonah']],
    ],
    now: [
      ['Favorite song', null, 0, { ask: 'Favorite song right now' }], ['Favorite show'], ['Obsession', null, 0, { ask: 'Current obsession' }], ['Book you are reading'], ['Best part of this week'], ['Favorite game to play', null, 0, { ask: 'Favorite game right now' }], ['Favorite app', null, 11],
      ['Favorite outfit'], ['Busy or relaxed weekends?', ['Busy', 'Relaxed'], 11], ['Something you look forward to'], ['Favorite toy', null, 0, { ask: 'Favorite toy right now' }], ['Best friend'],
    ],
  };
  const formOf = (o) => (!o ? 'text' : o === 'scale' ? 'scale' : o.length === 2 ? 'this' : 'pick');
  const START = Object.entries(SETS).flatMap(([topic, list]) => list.map(([q, o, ages, more]) => ({ topic, q, form: formOf(o), opts: Array.isArray(o) ? o : [], ages: ages || 0, ...more })));
  CC.questions = { TOPICS, START };
})();
