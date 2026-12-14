-- ============================================================================
--  SEED DATA — tracks, phases, curated content, and the quiz question bank
--  Run after schema.sql.  Users (admin + demo learner) are seeded here too.
-- ============================================================================
USE progression_db;

-- ────────────────────────────────────────────────────────────────────────────
-- USERS (admin + demo learner)
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO users (name, email, password_hash, role) VALUES
('System Administrator', 'admin@progression.com', '$2a$10$votIn9xJkBxLd1eyUJtUbO3mD5s9IbpvgBGUUCN5jqst57d2HqyW6', 'admin'),
('Demo Learner', 'learner@progression.com', '$2a$10$OLvp9TqJz8VxNvkEuN1eM.zOZAbUIedfRouo/2oDPudzY.Z1rwHnu', 'learner');

-- ────────────────────────────────────────────────────────────────────────────
-- TRACKS
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO tracks (id, name, description, icon, sort_order) VALUES
(1, 'C Programming', 'From your first "hello world" to pointers, dynamic memory, and real project design. Built around the classic K&R curriculum.', '⚙️', 1),
(2, 'Web Development', 'HTML, CSS and JavaScript foundations, then modern layouts, the DOM, ES6+ and building real apps against REST APIs.', '🌐', 2);

-- ────────────────────────────────────────────────────────────────────────────
-- PHASES (three per track: Foundations → Core Concepts → Applied Practice)
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO phases (id, track_id, name, phase_order, description, pass_score, quiz_size) VALUES
(1, 1, 'Foundations',        1, 'Variables, data types, operators, control flow, loops and functions in C.', 70, 8),
(2, 1, 'Core Concepts',      2, 'Pointers, arrays, strings, structures, dynamic memory and file I/O.',       70, 8),
(3, 1, 'Applied Practice',   3, 'Recursion, linked lists, sorting, memory safety and designing C programs.', 75, 8),
(4, 2, 'Foundations',        1, 'How the web works, HTML structure and semantics, CSS basics and JavaScript first steps.', 70, 8),
(5, 2, 'Core Concepts',      2, 'Flexbox and Grid layout, DOM manipulation, events and modern ES6+ JavaScript.', 70, 8),
(6, 2, 'Applied Practice',   3, 'Asynchronous APIs, React, web security and building a deployable web project.', 75, 8);

-- ────────────────────────────────────────────────────────────────────────────
-- CONTENT (curated, multi-source; topic + depth + type feed the WDM engine)
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO content (phase_id, title, source, url, resource_type, topic, depth, sort_order) VALUES
-- ══ Track 1 · Phase 1 · C Foundations ══
(1, 'C Programming — Full Course with Dr. Chuck (K&R, 19h)', 'YouTube (freeCodeCamp)', 'https://www.youtube.com/watch?v=PaPN51Mm5qQ', 'video', 'variables-types', 2, 1),
(1, 'C Programming Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/c-tutorial/', 'article', 'variables-types', 1, 2),
(1, 'Data Types in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/data-types-in-c/', 'article', 'variables-types', 2, 3),
(1, 'Operators in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/operators-in-c/', 'article', 'operators', 2, 4),
(1, 'Decision Making Statements in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/decision-making-statements-in-c/', 'article', 'control-flow', 2, 5),
(1, 'Loop Control in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/loop-control-in-c/', 'article', 'loops', 2, 6),
(1, 'Functions in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/function-in-c/', 'article', 'functions', 3, 7),
(1, 'C Practice Problems (freeCodeCamp / HackerRank)', 'Practice', 'https://www.hackerrank.com/domains/c', 'practice', 'input-output', 4, 8),

-- ══ Track 1 · Phase 2 · C Core Concepts ══
(2, 'Pointers in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/pointers-in-c/', 'article', 'pointers', 2, 1),
(2, 'Pointers and Functions in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/pointers-and-functions-in-c/', 'article', 'pointers', 3, 2),
(2, 'C Arrays', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/c-arrays/', 'article', 'arrays', 2, 3),
(2, 'C Strings', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/c-strings/', 'article', 'strings', 2, 4),
(2, 'Structures in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/structures-in-c/', 'article', 'structs', 3, 5),
(2, 'Dynamic Memory Allocation in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/dynamic-memory-allocation-in-c/', 'article', 'memory-allocation', 3, 6),
(2, 'File Handling in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/file-handling-c/', 'article', 'file-io', 3, 7),
(2, 'C Pointers Practice Challenge', 'Practice', 'https://www.hackerrank.com/challenges/c-pointers', 'practice', 'pointers', 4, 8),

-- ══ Track 1 · Phase 3 · C Applied Practice ══
(3, 'Recursion in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/recursion-c/', 'article', 'recursion', 3, 1),
(3, 'Linked List — Data Structure and Algorithm Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/linked-list-data-structure-and-algorithm-tutorial/', 'article', 'linked-lists', 3, 2),
(3, 'Sorting Algorithms in C', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/sorting-algorithms-c/', 'article', 'sorting', 3, 3),
(3, 'The C Standard (C11 Draft, reference)', 'Reference', 'https://port70.net/~nsz/c/c11/n1570.html', 'article', 'project-design', 5, 4),
(3, 'Linked Lists — Implementation Challenge', 'Practice', 'https://www.hackerrank.com/challenges/linked-lists', 'practice', 'linked-lists', 4, 5),
(3, 'Arrays — Dynamic Input Challenge', 'Practice', 'https://www.hackerrank.com/challenges/c-arrays-1', 'practice', 'arrays', 4, 6),
(3, 'Valgrind — Memory Error Detection Tool', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/valgrind/', 'article', 'memory-patterns', 4, 7),
(3, 'CSES Problem Set (sorted practice by difficulty)', 'Reference', 'https://cses.fi/problemset/', 'practice', 'project-design', 5, 8),

-- ══ Track 2 · Phase 1 · Web Foundations ══
(4, 'Learn HTML5 & CSS3 — Full Course (freeCodeCamp)', 'YouTube (freeCodeCamp)', 'https://www.youtube.com/watch?v=QU8RQTQ98rE', 'video', 'html', 1, 1),
(4, 'Structuring a Page with HTML (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/Getting_started_with_the_web/Structuring_a_page_with_HTML', 'article', 'html', 1, 2),
(4, 'HTML Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/html/', 'article', 'html', 1, 3),
(4, 'CSS Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/css/', 'article', 'css', 1, 4),
(4, 'The CSS Box Model (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/The_box_model', 'article', 'css', 2, 5),
(4, 'JavaScript First Steps (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/JavaScript/First_steps', 'article', 'js-basics', 1, 6),
(4, 'Learn JavaScript — Full Course (freeCodeCamp)', 'YouTube (freeCodeCamp)', 'https://www.youtube.com/watch?v=PkZNo7MFNFg', 'video', 'js-basics', 2, 7),
(4, 'Responsive Web Design Certification (hands-on)', 'freeCodeCamp', 'https://www.freecodecamp.org/learn/responsive-web-design', 'practice', 'css', 4, 8),

-- ══ Track 2 · Phase 2 · Web Core Concepts ══
(5, 'Using Flexbox (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox', 'article', 'css-layout', 2, 1),
(5, 'Using CSS Grid Layout (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Grid_layout', 'article', 'css-layout', 2, 2),
(5, 'Document Object Model (DOM) — Web API', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model', 'article', 'dom', 3, 3),
(5, 'DOM in JavaScript', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/dom-javascript/', 'article', 'dom', 2, 4),
(5, 'JavaScript Events', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/javascript-events/', 'article', 'events', 2, 5),
(5, 'Arrow Function Expressions — Reference', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions', 'article', 'es6', 3, 6),
(5, 'JavaScript Algorithms & Data Structures Certification (hands-on)', 'freeCodeCamp', 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures', 'practice', 'es6', 4, 7),
(5, 'Web Storage API (localStorage)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API', 'article', 'forms-data', 3, 8),

-- ══ Track 2 · Phase 3 · Web Applied Practice ══
(6, 'Learn NodeJS — Full Course (freeCodeCamp)', 'YouTube (freeCodeCamp)', 'https://www.youtube.com/watch?v=Oe421EPjeBE', 'video', 'async-api', 3, 1),
(6, 'Using the Fetch API', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch', 'article', 'async-api', 3, 2),
(6, 'REST API Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/rest-api/', 'article', 'async-api', 2, 3),
(6, 'Learn React — Full Course (freeCodeCamp)', 'YouTube (freeCodeCamp)', 'https://www.youtube.com/watch?v=bMknfKXIFA8', 'video', 'react', 3, 4),
(6, 'Cross-Site Scripting (XSS) — OWASP Cheat Sheet', 'Reference (OWASP)', 'https://owasp.org/www-community/attacks/xss/', 'article', 'web-security', 3, 5),
(6, 'npm Tutorial', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/npm/', 'article', 'build-tools', 2, 6),
(6, 'Back-End Development & APIs Certification (hands-on)', 'freeCodeCamp', 'https://www.freecodecamp.org/learn/back-end-development-and-apis', 'practice', 'async-api', 4, 7),
(6, 'JavaScript Modules (MDN Learn)', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Modules', 'article', 'project-design', 3, 8);

-- ────────────────────────────────────────────────────────────────────────────
-- QUIZ_QUESTIONS — 15 questions per phase (quizzes draw 8 at random)
-- ════════════════════════════════════════════════════════════════════════════

-- ══ Phase 1 · C Foundations ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(1, 'Which keyword declares an integer variable in C?', 'integer', 'int', 'float', 'char*', 1, 'variables-types'),
(1, 'On a typical modern system, how many bytes is a char variable?', '1', '2', '4', '8', 0, 'variables-types'),
(1, 'What is the result of 7 % 3 in C?', '2', '0', '1', '3', 2, 'operators'),
(1, 'Which operator is used to test whether two values are equal?', ' =', ' = =', ' = ==', ' ==', 3, 'operators'),
(1, 'What does a C do-while loop guarantee?', 'It never runs', 'The body runs at least once', 'It always runs exactly twice', 'It cannot contain a break statement', 1, 'loops'),
(1, 'How many times does for(int i = 0; i < 5; i++) { ... } execute its body?', '4', '5', '6', 'Infinite', 1, 'loops'),
(1, 'What does the continue statement do inside a loop?', 'Exits the loop completely', 'Restarts the program', 'Skips to the next iteration', 'Restarts the current iteration', 2, 'loops'),
(1, 'In a switch statement, which keyword stops execution from falling through to the next case?', 'stop', 'return', 'else', 'break', 3, 'control-flow'),
(1, 'What is the purpose of the return statement in a function?', 'It sends a value back to the caller', 'It ends the whole program', 'It declares a local variable', 'It imports a header file', 0, 'functions'),
(1, 'Which header file must be included to use printf?', 'math.h', 'stdio.h', 'string.h', 'stdlib.h', 1, 'input-output'),
(1, 'Which function safely reads a line of text from the keyboard?', 'scanf("%s", ...)', 'fgets', 'gets', 'readline', 1, 'input-output'),
(1, 'What does the postfix expression i++ do?', 'Adds 1 to i, usable after the expression', 'Subtracts 1 from i', 'Increments i and returns the old value before incrementing in all contexts', 'Does nothing', 0, 'operators'),
(1, 'int x = 5; if (x > 3) printf("A"); else printf("B");  — what is printed?', 'A', 'B', 'AB', 'Compile error', 0, 'control-flow'),
(1, 'What is a function prototype?', 'The function''s body', 'A declaration specifying return type, name and parameters before the function is used', 'A macro for the preprocessor', 'A comment documenting the function', 1, 'functions'),
(1, 'Which loop checks its condition BEFORE the first iteration?', 'do-while', 'for', 'both for and while', 'none of these', 2, 'loops');

-- ══ Phase 2 · C Core Concepts ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(2, 'What does the * operator do when applied to a pointer variable?', 'Multiplies two numbers', 'Takes the address of a variable', 'Accesses the value stored at the address the pointer holds', 'Dereferences a reference', 2, 'pointers'),
(2, 'What does the & operator give you when applied to a variable?', 'Its value', 'Its memory address', 'Its type', 'Its name', 1, 'pointers'),
(2, 'What is a NULL pointer?', 'A pointer to the first byte of memory', 'A pointer that holds no valid address', 'A pointer to a null character', 'An uninitialized global variable', 1, 'pointers'),
(2, 'How do you access the third element of int a[10];?', 'a[3]', 'a[2]', 'a(3)', 'element3(a)', 1, 'arrays'),
(2, 'If int is 4 bytes, how large is int a[5] in memory?', '5 bytes', '10 bytes', '20 bytes', '50 bytes', 2, 'arrays'),
(2, 'When an array is passed to a function, what actually happens?', 'A full copy of the array is made', 'The array name decays to a pointer to its first element', 'The array is moved to the stack', 'The function receives the array by reference automatically', 1, 'arrays'),
(2, 'How does a C string end?', 'With a newline character', 'With a null character ''\\0''', 'With a -1 sentinel value', 'Strings have no terminator', 1, 'strings'),
(2, 'Which header file declares the strlen function?', 'stdio.h', 'stdlib.h', 'string.h', 'math.h', 2, 'strings'),
(2, 'How do you access the member x of struct Point s through a pointer p?', 'p.x', 'p->x', '(*p).x is the only way', 'p::x', 1, 'structs'),
(2, 'Which function allocates raw memory at runtime?', 'new', 'malloc', 'allocate', 'create', 1, 'memory-allocation'),
(2, 'What is a memory leak?', 'A bug where memory is freed twice', 'Dynamically allocated memory that is never freed', 'When RAM physically fails', 'A variable that overflows its type', 1, 'memory-allocation'),
(2, 'Which fopen mode opens a file for writing, creating it if needed (and truncating it if it exists)?', '"r"', '"w"', '"a"', '"x"', 1, 'file-io'),
(2, 'Which function writes a NUL-terminated string to an open FILE* stream?', 'fputc', 'fwrite', 'fputs', 'fprintf only', 2, 'file-io'),
(2, 'If p is an int* and n is an int, what does p + n advance the pointer by?', 'n bytes', 'n * sizeof(int) bytes', 'n elements of any size', 'It is a compile error', 1, 'pointers'),
(2, 'After calling free(p), what should a well-written program do with p next?', 'Use it immediately', 'Assign it NULL to avoid a dangling pointer', 'Call free(p) again to be safe', 'Nothing — p automatically becomes NULL', 1, 'memory-allocation');

-- ══ Phase 3 · C Applied Practice ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(3, 'What does every correct recursive function need to avoid infinite recursion?', 'A global variable', 'A base case (termination condition)', 'A loop', 'Static memory allocation', 1, 'recursion'),
(3, 'What is 4! (four factorial)?', '16', '24', '12', '10', 1, 'recursion'),
(3, 'What does each node of a singly linked list contain?', 'Only data', 'Data and a pointer to the next node', 'Data and pointers to both neighbours', 'Only a pointer', 1, 'linked-lists'),
(3, 'What is the worst-case time complexity of searching a linked list of n nodes?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 2, 'linked-lists'),
(3, 'Which sorting algorithm repeatedly selects the minimum element and swaps it into place?', 'Quick sort', 'Merge sort', 'Bubble sort', 'Selection sort', 3, 'sorting'),
(3, 'Which sorting algorithm is stable and guarantees O(n log n) in the worst case?', 'Quick sort', 'Merge sort', 'Bubble sort', 'Selection sort', 1, 'sorting'),
(3, 'What is the worst-case time complexity of bubble sort?', 'O(n)', 'O(n log n)', 'O(n²)', 'O(2ⁿ)', 2, 'sorting'),
(3, 'What does free(p) do?', 'Sets p to NULL automatically', 'Returns the memory p points to the heap for reuse', 'Zeroes the memory before returning it', 'Deallocates only arrays', 1, 'memory-patterns'),
(3, 'What is a dangling pointer?', 'A pointer that points to freed memory', 'A pointer that points to a struct', 'An uninitialized pointer with value 0', 'A pointer declared as const', 0, 'memory-patterns'),
(3, 'Which is good practice when structuring a large C program?', 'Put everything in one .c file', 'Split code into several .c files with shared .h headers', 'Use only macros for functions', 'Avoid functions entirely', 1, 'project-design'),
(3, 'Which problem is a natural fit for a recursive solution?', 'Traversing a tree', 'Printing a fixed string', 'Reading one line of input', 'Swapping two variables', 0, 'recursion'),
(3, 'In a singly linked list, which operation is O(1) if you keep a pointer to the head?', 'Searching for the last node', 'Inserting a node at the head', 'Deleting the last node', 'Accessing the nth node', 1, 'linked-lists'),
(3, 'Which tool is commonly used to detect memory errors (leaks, overflows) in C programs?', 'GDB only', 'Valgrind', 'Make', 'Git', 1, 'memory-patterns'),
(3, 'What is the purpose of #ifndef / #define / #endif include guards?', 'To hide code from the linker', 'To prevent the same header being included more than once', 'To declare inline functions', 'To disable the preprocessor', 1, 'project-design'),
(3, 'In quicksort, what is the role of the pivot?', 'It sorts the array in place without recursion', 'It partitions the array into elements lower and higher than it', 'It stores the final sorted result', 'It measures the average value', 1, 'sorting');

-- ══ Phase 4 · Web Foundations ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(4, 'What does HTML stand for?', 'HyperText Markup Language', 'HighText Machine Language', 'Hyperlink and Text Markup Language', 'Home Tool Markup Language', 0, 'html'),
(4, 'Which element creates the largest, most important heading?', '<h6>', '<head>', '<h1>', '<title>', 2, 'html'),
(4, 'Which element creates a hyperlink?', '<link>', '<a>', '<href>', '<url>', 1, 'html'),
(4, 'What is the correct way to embed an image in HTML?', '<img src="pic.jpg" alt="description">', '<image src="pic.jpg">', '<img href="pic.jpg">', '<src="pic.jpg" img alt="">', 0, 'html'),
(4, 'Which of these is a semantic HTML element?', '<div>', '<span>', '<article>', '<b>', 2, 'html'),
(4, 'What does CSS stand for?', 'Creative Style Sheets', 'Cascading Style Sheets', 'Computer Style Syntax', 'Colorful Style Statements', 1, 'css'),
(4, 'Which CSS property changes the color of text inside an element?', 'font-color', 'text-style', 'color', 'foreground', 2, 'css'),
(4, 'From the inside out, what makes up the CSS box model?', 'content → margin → padding → border', 'content → padding → border → margin', 'padding → content → margin → border', 'border → padding → content → margin', 1, 'css'),
(4, 'Which selector targets all elements with class="box"?', '#box', 'box', '*.box', '.box', 3, 'css'),
(4, 'Which keyword declares a block-scoped, reassignable variable in modern JavaScript?', 'var', 'let', 'static', 'dim', 1, 'js-basics'),
(4, 'What does console.log(x) do?', 'Prints x to a paper printer', 'Writes x to the browser''s developer console', 'Sends x to the server', 'Stores x in local storage', 1, 'js-basics'),
(4, 'What does typeof "hello" return?', '"word"', '"char"', '"string"', '"text"', 2, 'js-basics'),
(4, 'When you type a URL into the browser, what fundamentally happens?', 'The browser opens a file on your computer', 'The browser sends an HTTP request to a server', 'The server dials your computer', 'Nothing until you install an extension', 1, 'web-architecture'),
(4, 'What does HTTP stand for?', 'HyperText Transfer Protocol', 'High Transfer Text Protocol', 'Hyperlink Transfer Process', 'Host Transfer Text Protocol', 0, 'web-architecture'),
(4, 'What does appending !important to a CSS declaration do?', 'Makes the file load faster', 'Gives that declaration the highest priority in the cascade', 'Disables the browser cache', 'Requires a matching selector', 1, 'css');

-- ══ Phase 5 · Web Core Concepts ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(5, 'Which CSS property turns an element into a flex container?', 'flex: on', 'display: flex', 'layout: flex', 'position: flex', 1, 'css-layout'),
(5, 'In a flex container, what does justify-content control?', 'Alignment of items along the main axis', 'The font size of items', 'The z-index of items', 'The gap between rows only', 0, 'css-layout'),
(5, 'Compared to flexbox, CSS Grid is best described as a…', '1D layout system', '2D layout system for rows and columns', 'Table formatting tool', 'Animation framework', 1, 'css-layout'),
(5, 'What is the purpose of the gap property in flexbox/grid?', 'It removes child elements', 'It sets the space between items without using margins', 'It sets the border width', 'It enables scrolling', 1, 'css-layout'),
(5, 'Which method selects a single element by its id in JavaScript?', 'document.getElementsByClassName', 'document.querySelector("#id")', 'document.getElementById("id")', 'both B and C', 3, 'dom'),
(5, 'Which method inserts a new node at the end of a parent element?', 'element.insertBefore', 'element.append', 'element.prepend', 'element.replace', 1, 'dom'),
(5, 'What does element.textContent do?', 'Returns the element''s CSS text', 'Gets or sets the text content inside the element', 'Returns the HTML source of the page', 'Creates a text node and returns it', 1, 'dom'),
(5, 'Which method attaches an event handler to an element?', 'element.on("click", fn)', 'element.addEventListener("click", fn)', 'element.attachEvent(fn)', 'element.bindEvent("click", fn)', 1, 'events'),
(5, 'What is event bubbling?', 'The event is dispatched twice', 'The event travels from the target element up through its ancestors', 'The event is caught by the server', 'The event loops until stopped', 1, 'events'),
(5, 'What is special about an arrow function''s this value?', 'It is always the global object', 'It is dynamically bound per call', 'It is lexically inherited from the enclosing scope', 'It cannot be used with return', 2, 'es6'),
(5, 'What does the const keyword prevent?', 'Reading the variable', 'Modifying the contents of an object', 'Reassignment of the variable binding', 'Using the variable in a loop', 2, 'es6'),
(5, 'Which syntax interpolates a value into a template literal?', '<% value %>', '{{value}}', '${value}', '=> value', 2, 'es6'),
(5, 'Which HTML attribute makes a form field mandatory before submission?', 'validate="true"', 'required', 'mandatory', 'check="on"', 1, 'forms-data'),
(5, 'What is window.localStorage used for?', 'Server-side session storage', 'Persistent client-side key-value storage that survives page reloads', 'Caching DNS lookups', 'Storing CSS', 1, 'forms-data'),
(5, 'What does the spread operator (...) do in [...arr, extra]??', 'Deletes arr', 'Creates a new array with arr''s elements plus extra', 'Sorts arr in place', 'Joins arr into a string', 1, 'es6');

-- ══ Phase 6 · Web Applied Practice ══
INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic) VALUES
(6, 'What does the fetch() API return?', 'The response body directly', 'A Promise that resolves to a Response', 'A synchronous string', 'An XML object', 1, 'async-api'),
(6, 'How does async/await simplify promises?', 'It removes the need for promises', 'It lets you write sequential-looking code that pauses with await inside an async function', 'It runs JavaScript on the server', 'It converts callbacks to classes', 1, 'async-api'),
(6, 'What does an HTTP status code of 200 mean?', 'The server is restarting', 'OK — the request succeeded', 'The resource moved permanently', 'A client error occurred', 1, 'async-api'),
(6, 'Which HTTP method is conventionally used to replace/update a whole resource?', 'GET', 'DELETE', 'PUT', 'HEAD', 2, 'async-api'),
(6, 'In React, what is a component most simply?', 'A CSS class', 'A function that returns JSX describing UI', 'A database table', 'A DOM node', 1, 'react'),
(6, 'How does React update the UI when state changes?', 'The developer manually rewrites the DOM', 'Calling the state setter re-renders the component with the new state', 'The browser reloads the page', 'CSS animations handle it', 1, 'react'),
(6, 'What are props in React?', 'Private state variables', 'Read-only data passed from a parent component to a child', 'Server-side variables', 'CSS properties', 1, 'react'),
(6, 'Why do you give a key prop to items in a React list?', 'It encrypts the list', 'It helps React identify which items changed for efficient reconciliation', 'It sorts the list', 'It makes the list responsive', 1, 'react'),
(6, 'What is Cross-Site Scripting (XSS)?', 'A CSS technique', 'An attack where malicious script is injected into a trusted web page', 'A REST verb', 'A version of HTTP', 1, 'web-security'),
(6, 'Which is the most direct way to help prevent XSS?', 'Use more <div> elements', 'Escape/sanitize user input before rendering it', 'Disable JavaScript entirely for all users', 'Increase the font size', 1, 'web-security'),
(6, 'What does a bundler such as Vite or webpack do?', 'Minifies images', 'Bundles many JS/CSS modules into optimized files the browser can load', 'Compiles Java bytecode', 'Hosts the production server', 1, 'build-tools'),
(6, 'Why do projects use a package manager like npm?', 'To write HTML', 'To install, version and manage dependencies automatically', 'To host databases', 'To design UIs', 1, 'build-tools'),
(6, 'Which is good practice when calling an API from browser code?', 'Ignore the response', 'Wrap the request in try/catch (or .catch) and handle errors', 'Always assume status 200', 'Disable the network', 1, 'project-design'),
(6, 'What is progressive enhancement?', 'Adding features only for logged-in users', 'Delivering a solid base experience first, then enhancing it with JS/CSS capabilities', 'Upgrading the server hardware', 'Using the newest framework', 1, 'project-design'),
(6, 'What is CORS?', 'A browser mechanism that lets/limits cross-origin requests', 'A CSS layout mode', 'A type of HTTP header encryption', 'A React hook', 0, 'async-api');
