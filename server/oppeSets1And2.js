// Server-side authoritative question bank: Sets 1 & 2 (exact original IITM BS OPPE papers).
// NEVER import this module from frontend src/ code — hidden test cases and reference
// solutions must remain strictly server-side.

export const SET_1_JAN_2025 = {
  set_number: 1,
  slug: 'oppe-set-1-jan-2025',
  title: 'Set 1: January 2025 OPPE',
  subtitle: 'Python Fundamentals (Original Paper)',
  source_label: 'IITM BS OPPE — January 2025 Pattern',
  description:
    'Official January 2025 Python OPPE structure covering basic functions, list & 2D array processing, railway ticket booking dictionary analysis, and file-based string rearrangement.',
  duration_minutes: 120,
  total_marks: 100,
  questions: [
    // ── Section 1 (3 basic function-type questions) ──────────────────────────
    {
      section: 1,
      question_number: 1,
      order_index: 1,
      slug: 's1-is-multiple',
      title: 'Check if Either of Two Numbers is a Multiple of the Other',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'is_multiple',
      description: [
        'Write a function `is_multiple` that takes two integers as input and returns `True` if either number is a multiple of the other, otherwise `False`.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, just complete the required function definition.',
      ].join('\n'),
      input_format: 'Two integer parameters `a` and `b`.',
      output_format: 'Return a boolean (`True` or `False`).',
      constraints: [
        'a and b are integers (-10^6 <= a, b <= 10^6).',
        'Do not call input() or print().',
      ],
      starter_code: `def is_multiple(a, b):\n    # Write your solution here\n    pass\n`,
      examples: [
        { input: 'is_multiple(10, 5)', output: 'True', explanation: '10 is a multiple of 5' },
        { input: 'is_multiple(6, 18)', output: 'True', explanation: '18 is a multiple of 6' },
        {
          input: 'is_multiple(7, 3)',
          output: 'False',
          explanation: 'neither is a multiple of the other',
        },
        { input: 'is_multiple(8, 16)', output: 'True', explanation: '16 is a multiple of 8' },
      ],
      reference_solution: `def is_multiple(a, b):\n    if a == 0 or b == 0:\n        return True\n    return a % b == 0 or b % a == 0\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: { args: [10, 5] },
          expected_output: true,
          explanation: '10 is a multiple of 5',
        },
        {
          is_sample: true,
          input_data: { args: [6, 18] },
          expected_output: true,
          explanation: '18 is a multiple of 6',
        },
        {
          is_sample: true,
          input_data: { args: [7, 3] },
          expected_output: false,
          explanation: 'Neither is a multiple of the other',
        },
        { is_sample: false, input_data: { args: [8, 16] }, expected_output: true },
        { is_sample: false, input_data: { args: [-12, 4] }, expected_output: true },
        { is_sample: false, input_data: { args: [5, -15] }, expected_output: true },
        { is_sample: false, input_data: { args: [13, 13] }, expected_output: true },
        { is_sample: false, input_data: { args: [11, 17] }, expected_output: false },
        { is_sample: false, input_data: { args: [0, 9] }, expected_output: true },
        { is_sample: false, input_data: { args: [1, 999] }, expected_output: true },
      ],
    },
    {
      section: 1,
      question_number: 2,
      order_index: 2,
      slug: 's1-same-vowel-ends',
      title: 'Check if a String Starts and Ends with the Same Vowel (Case Insensitive)',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'starts_and_ends_with_same_vowel',
      description: [
        'Write a function `starts_and_ends_with_same_vowel` that takes a string as input and returns `True` if the string starts and ends with the same vowel (case insensitive), otherwise `False`.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, just complete the required function definition.',
      ].join('\n'),
      input_format: 'A single string parameter `s`.',
      output_format: 'Return a boolean (`True` or `False`).',
      constraints: [
        'Vowels are a, e, i, o, u (case-insensitive).',
        'Return False for an empty string.',
      ],
      starter_code: `def starts_and_ends_with_same_vowel(s):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input: 'starts_and_ends_with_same_vowel("Apple")',
          output: 'False',
          explanation: 'starts with A and ends with e, different vowels',
        },
        {
          input: 'starts_and_ends_with_same_vowel("Atta")',
          output: 'True',
          explanation: 'starts with A and ends with a, same letter and vowel',
        },
        {
          input: 'starts_and_ends_with_same_vowel("Tart")',
          output: 'False',
          explanation: 'starts with T, ends with t, same letter but not vowel',
        },
        {
          input: 'starts_and_ends_with_same_vowel("umbrella")',
          output: 'False',
          explanation: 'starts with u, ends with a, different vowels',
        },
      ],
      reference_solution: `def starts_and_ends_with_same_vowel(s):\n    if not s:\n        return False\n    first = s[0].lower()\n    last = s[-1].lower()\n    return first in 'aeiou' and first == last\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: { args: ['Apple'] },
          expected_output: false,
          explanation: 'Different vowels A and e',
        },
        {
          is_sample: true,
          input_data: { args: ['Atta'] },
          expected_output: true,
          explanation: 'Same vowel A and a',
        },
        {
          is_sample: true,
          input_data: { args: ['Tart'] },
          expected_output: false,
          explanation: 'Same letter but not a vowel',
        },
        { is_sample: false, input_data: { args: ['umbrella'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['Eerie'] }, expected_output: true },
        { is_sample: false, input_data: { args: ['India'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['Ohio'] }, expected_output: true },
        { is_sample: false, input_data: { args: ['U'] }, expected_output: true },
        { is_sample: false, input_data: { args: ['z'] }, expected_output: false },
        { is_sample: false, input_data: { args: [''] }, expected_output: false },
      ],
    },
    {
      section: 1,
      question_number: 3,
      order_index: 3,
      slug: 's1-middle-elems-tuple',
      title: 'Rearrange Even Length Tuple by Placing Middle Elements at Ends',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'add_middle_elems_to_ends_in_even_length_tuple',
      description: [
        'Write a function `add_middle_elems_to_ends_in_even_length_tuple` that takes a tuple of even length and performs the following operations:',
        '',
        '- Extract the two middle elements.',
        '- Place the first middle element at the beginning and the second middle element at the end.',
        '- Return the newly rearranged tuple.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, just complete the required function definition.',
      ].join('\n'),
      input_format: 'A tuple `t` of even length (>= 2).',
      output_format: 'Return the rearranged tuple of the same length.',
      constraints: ['len(t) is even and len(t) >= 2.', 'Do not mutate external state.'],
      starter_code: `def add_middle_elems_to_ends_in_even_length_tuple(t):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input: 'add_middle_elems_to_ends_in_even_length_tuple((10, 20, 30, 40))',
          output: '(20, 10, 40, 30)',
        },
        {
          input: 'add_middle_elems_to_ends_in_even_length_tuple(("Lenovo", "Dell", "HP", "Asus"))',
          output: '("Dell", "Lenovo", "Asus", "HP")',
        },
      ],
      reference_solution: `def add_middle_elems_to_ends_in_even_length_tuple(t):\n    mid = len(t) // 2\n    return (t[mid - 1],) + t[:mid - 1] + t[mid + 1:] + (t[mid],)\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: { args: [[10, 20, 30, 40]], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: [20, 10, 40, 30] },
        },
        {
          is_sample: true,
          input_data: { args: [['Lenovo', 'Dell', 'HP', 'Asus']], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: ['Dell', 'Lenovo', 'Asus', 'HP'] },
        },
        {
          is_sample: false,
          input_data: { args: [[1, 2]], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: [1, 2] },
        },
        {
          is_sample: false,
          input_data: { args: [[1, 2, 3, 4, 5, 6]], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: [3, 1, 2, 5, 6, 4] },
        },
        {
          is_sample: false,
          input_data: { args: [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: ['d', 'a', 'b', 'c', 'f', 'g', 'h', 'e'] },
        },
        {
          is_sample: false,
          input_data: { args: [[-5, 0, 5, 10]], arg_types: ['tuple'] },
          expected_output: { __type__: 'tuple', value: [0, -5, 10, 5] },
        },
      ],
    },

    // ── Section 2 (2 intermediate questions) ─────────────────────────────────
    {
      section: 2,
      question_number: 1,
      order_index: 4,
      slug: 's1-count-strings-3-or-5',
      title: 'Count Strings with Length Divisible by Either 3 or 5',
      question_type: 'function',
      difficulty: 'medium',
      marks: 20,
      function_name: 'count_strings_length_divisible_by_3_or_5',
      description: [
        'Write a function `count_strings_length_divisible_by_3_or_5(strings)` that takes a list of strings and counts how many strings have lengths divisible by either 3 or 5.',
        '',
        '**Explanation of example:**',
        '- `"misunderstanding"` has 16 characters which is not divisible by either 3 or 5. Thus not counted.',
        '- `"inconsiderately"` has 15 characters which is divisible by both 3 and 5. Thus counted.',
        '- `"characters"` has 10 characters which is divisible by 5. Thus counted.',
        '- `"computers"` has 9 characters which is divisible by 3. Thus counted.',
      ].join('\n'),
      input_format: 'A list of strings `strings`.',
      output_format: 'Return an integer count.',
      constraints: [
        '0 <= len(strings) <= 10^4.',
        'A string whose length is divisible by both 3 and 5 is counted only once.',
      ],
      starter_code: `def count_strings_length_divisible_by_3_or_5(strings):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input:
            'count_strings_length_divisible_by_3_or_5(["misunderstanding", "inconsiderately", "characters", "computers"])',
          output: '3',
          explanation: 'Lengths are 16 (no), 15 (yes), 10 (yes), 9 (yes).',
        },
        {
          input: 'count_strings_length_divisible_by_3_or_5(["cat", "hi", "apple"])',
          output: '2',
          explanation: '"cat" (3) and "apple" (5) qualify.',
        },
      ],
      reference_solution: `def count_strings_length_divisible_by_3_or_5(strings):\n    return sum(1 for s in strings if len(s) % 3 == 0 or len(s) % 5 == 0)\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: {
            args: [['misunderstanding', 'inconsiderately', 'characters', 'computers']],
          },
          expected_output: 3,
        },
        {
          is_sample: true,
          input_data: { args: [['cat', 'hi', 'apple']] },
          expected_output: 2,
        },
        { is_sample: false, input_data: { args: [[]] }, expected_output: 0 },
        { is_sample: false, input_data: { args: [['a', 'ab', 'abcd', 'abcdefg']] }, expected_output: 0 },
        { is_sample: false, input_data: { args: [['abcdefghijklmno', '12345', 'xyz']] }, expected_output: 3 },
        { is_sample: false, input_data: { args: [['', 'one', 'four', 'seven', 'twelve']] }, expected_output: 4 },
        { is_sample: false, input_data: { args: [['python', 'java', 'rust', 'swift', 'kotlin']] }, expected_output: 3 },
      ],
    },
    {
      section: 2,
      question_number: 2,
      order_index: 5,
      slug: 's1-threshold-2d-array',
      title: 'Thresholding a 2D Array and Printing with * and @',
      question_type: 'stdin_stdout',
      difficulty: 'medium',
      marks: 20,
      function_name: null,
      description: [
        'Given an `n x n` 2D array of integers (0 to 255) and a threshold `t`, replace each value with `@` if it is greater than or equal to `t`, otherwise replace it with `*`.',
        '',
        '*Word of wisdom:* This task is also known as thresholding in image processing. Usually image pixels are represented with values from 0-255.',
      ].join('\n'),
      input_format:
        'The first line contains two integers: `n` (the number of rows of the image) and `t` (the threshold).\nThe next `n` lines contain `n` integers (in the range 0-255) for the image.',
      output_format:
        'Print the thresholded array, each element separated by spaces over multiple lines.\nThere should be no space in the beginning or the end of each line.',
      constraints: ['1 <= n <= 50', '0 <= t <= 255', '0 <= pixel <= 255'],
      starter_code: `# Read input using input() and print the thresholded grid\n`,
      examples: [
        { input: '3 5\n7 2 8\n4 5 3\n6 0 7', output: '@ * @\n* @ *\n@ * @' },
        { input: '2 50\n10 70\n60 40', output: '* @\n@ *' },
      ],
      reference_solution: `n, t = map(int, input().split())\nfor _ in range(n):\n    vals = map(int, input().split())\n    print(' '.join('@' if v >= t else '*' for v in vals))\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: '3 5\n7 2 8\n4 5 3\n6 0 7\n',
          expected_output: '@ * @\n* @ *\n@ * @',
        },
        {
          is_sample: true,
          input_data: '2 50\n10 70\n60 40\n',
          expected_output: '* @\n@ *',
        },
        {
          is_sample: false,
          input_data: '1 100\n100\n',
          expected_output: '@',
        },
        {
          is_sample: false,
          input_data: '1 100\n99\n',
          expected_output: '*',
        },
        {
          is_sample: false,
          input_data: '4 128\n0 127 128 255\n255 128 127 0\n64 64 192 192\n128 128 127 127\n',
          expected_output: '* * @ @\n@ @ * *\n* * @ @\n@ @ * *',
        },
        {
          is_sample: false,
          input_data: '3 0\n0 1 2\n3 4 5\n6 7 8\n',
          expected_output: '@ @ @\n@ @ @\n@ @ @',
        },
      ],
    },

    // ── Section 3 (2 advanced questions) ─────────────────────────────────────
    {
      section: 3,
      question_number: 1,
      order_index: 6,
      slug: 's1-railway-bookings',
      title: 'Railway Ticket Booking Analysis',
      question_type: 'function',
      difficulty: 'hard',
      marks: 15,
      function_name: 'analyze_bookings',
      description: [
        'You are building a railway ticket analysis system that extracts information about the ticket bookings.',
        '',
        'The booking data is represented as a dictionary of dictionaries, where:',
        '- The key is the PNR number (`str`) representing the unique booking reference.',
        '- The value is a dictionary containing:',
        '  - `coach_type` (`str`): Type of the coach (`"1AC"`, `"2AC"`, `"3AC"`, `"SL"`, or `"1C"`).',
        '  - `ticket_rate` (`int`): Price for one person.',
        '  - `passengers` (`list` of `tuple`s): A list containing tuples of `(passenger_name, berth_preference)` where `berth_preference` is `"UB"`, `"LB"`, `"MB"`, `"SU"`, `"SL"`, or `None`.',
        '',
        'Implement a function `analyze_bookings(bookings, task)` where `task` can be one of the following:',
        '- `"ticket_prices"`: Computes a dictionary where the keys are the PNR numbers and the values are the total ticket price for each PNR.',
        '- `"total_revenue"`: Returns the total revenue generated from all ticket bookings.',
        '- `"berth_preference_count"`: Returns the count of passengers in each berth preference as a dictionary with `berth_preference` as the key and count as value. Include all possible berth preferences (`"LB"`, `"MB"`, `"SL"`, `"SU"`, `"UB"`, `None`) with value `0` if not present.',
        '- `"coach_type_count"`: Returns a count of passengers in each coach type as a dictionary with `coach_type` as key and passenger count as value. Only include coach types available in `bookings`.',
      ].join('\n'),
      input_format: 'Dictionary `bookings` and string `task`.',
      output_format: 'Depends on `task` (dictionary or integer).',
      constraints: [
        'All berth keys in berth_preference_count: "LB", "MB", "SL", "SU", "UB", None.',
        'Do not mutate the input dictionary.',
      ],
      starter_code: `def analyze_bookings(bookings, task):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input: 'analyze_bookings(bookings, "ticket_prices")',
          output: "{'PNR112': 1800, 'PNR123': 3000, 'PNR456': 1600, 'PNR789': 1500}",
        },
        {
          input: 'analyze_bookings(bookings, "total_revenue")',
          output: '7900',
        },
        {
          input: 'analyze_bookings(bookings, "berth_preference_count")',
          output: "{'LB': 1, 'MB': 2, 'SL': 0, 'SU': 1, 'UB': 3, None: 2}",
        },
        {
          input: 'analyze_bookings(bookings, "coach_type_count")',
          output: "{'2AC': 2, '3AC': 4, 'SL': 3}",
        },
      ],
      reference_solution: `def analyze_bookings(bookings, task):\n    if task == 'ticket_prices':\n        return {pnr: info['ticket_rate'] * len(info['passengers']) for pnr, info in bookings.items()}\n    if task == 'total_revenue':\n        return sum(info['ticket_rate'] * len(info['passengers']) for info in bookings.values())\n    if task == 'berth_preference_count':\n        counts = {'LB': 0, 'MB': 0, 'SL': 0, 'SU': 0, 'UB': 0, None: 0}\n        for info in bookings.values():\n            for _, berth in info['passengers']:\n                counts[berth] = counts.get(berth, 0) + 1\n        return counts\n    if task == 'coach_type_count':\n        counts = {}\n        for info in bookings.values():\n            coach = info['coach_type']\n            counts[coach] = counts.get(coach, 0) + len(info['passengers'])\n        return counts\n    raise ValueError(f'Unknown task: {task}')\n`,
      test_cases: (() => {
        const sampleBookings = {
          PNR112: {
            coach_type: '3AC',
            ticket_rate: 900,
            passengers: [
              ['Rahul', 'UB'],
              ['Baskar', null],
            ],
          },
          PNR123: {
            coach_type: '2AC',
            ticket_rate: 1500,
            passengers: [
              ['Amit', 'LB'],
              ['Ravi', 'UB'],
            ],
          },
          PNR456: {
            coach_type: '3AC',
            ticket_rate: 800,
            passengers: [
              ['Priya', 'MB'],
              ['Neha', null],
            ],
          },
          PNR789: {
            coach_type: 'SL',
            ticket_rate: 500,
            passengers: [
              ['Vikram', 'UB'],
              ['Kiran', 'MB'],
              ['Surya', 'SU'],
            ],
          },
        };
        const hiddenBookings = {
          PNR901: {
            coach_type: '1AC',
            ticket_rate: 3200,
            passengers: [['Meera', 'LB']],
          },
          PNR902: {
            coach_type: '1C',
            ticket_rate: 600,
            passengers: [
              ['Arjun', 'SL'],
              ['Kavya', 'SL'],
              ['Dev', null],
            ],
          },
          PNR903: {
            coach_type: '1AC',
            ticket_rate: 3200,
            passengers: [
              ['Ananya', 'LB'],
              ['Rohan', 'UB'],
            ],
          },
        };
        return [
          {
            is_sample: true,
            input_data: { args: [sampleBookings, 'ticket_prices'] },
            expected_output: { PNR112: 1800, PNR123: 3000, PNR456: 1600, PNR789: 1500 },
          },
          {
            is_sample: true,
            input_data: { args: [sampleBookings, 'total_revenue'] },
            expected_output: 7900,
          },
          {
            is_sample: false,
            input_data: { args: [sampleBookings, 'berth_preference_count'] },
            expected_output: { LB: 1, MB: 2, SL: 0, SU: 1, UB: 3, __none__: 2 },
            uses_none_key: true,
          },
          {
            is_sample: false,
            input_data: { args: [sampleBookings, 'coach_type_count'] },
            expected_output: { '2AC': 2, '3AC': 4, SL: 3 },
          },
          {
            is_sample: false,
            input_data: { args: [hiddenBookings, 'ticket_prices'] },
            expected_output: { PNR901: 3200, PNR902: 1800, PNR903: 6400 },
          },
          {
            is_sample: false,
            input_data: { args: [hiddenBookings, 'total_revenue'] },
            expected_output: 11400,
          },
          {
            is_sample: false,
            input_data: { args: [hiddenBookings, 'berth_preference_count'] },
            expected_output: { LB: 2, MB: 0, SL: 2, SU: 0, UB: 1, __none__: 1 },
            uses_none_key: true,
          },
          {
            is_sample: false,
            input_data: { args: [hiddenBookings, 'coach_type_count'] },
            expected_output: { '1AC': 3, '1C': 3 },
          },
        ];
      })(),
    },
    {
      section: 3,
      question_number: 2,
      order_index: 7,
      slug: 's1-string-rearrangement',
      title: 'String Rearrangement',
      question_type: 'file_in_stdout',
      difficulty: 'hard',
      marks: 15,
      function_name: null,
      file_name: 'input.txt',
      description: [
        'Write a program that takes a text file with several lines. Each line has a string followed by indices separated by commas. The program should rearrange the characters in the string according to the given indices and print the updated strings.',
        '',
        '- The indices specify the new order of characters in the string.',
        '- Each number corresponds to the position (1-based index) in the original string.',
        '',
        '**NOTE:** This is a file-in-stdout type question where the input is read from the file (`input.txt`, also passed as `sys.argv[1]`) and the output is printed in the standard output.',
      ].join('\n'),
      input_format:
        'A text file `input.txt` where each line has the form `string,i1,i2,...,ik` (1-based indices).',
      output_format:
        'For each line in the file, print the rearranged string on its own line in standard output.',
      constraints: [
        'Each index is a valid 1-based position into the string on that line.',
        'Read from `input.txt` (or `sys.argv[1]`).',
      ],
      starter_code: `# This is a file-in-stdout question.\n# The input file is available as 'input.txt' (and sys.argv[1]).\nwith open('input.txt', 'r') as f:\n    lines = f.read().splitlines()\n\n# Process lines and print output\n`,
      examples: [
        {
          input: 'hello,2,1,3,5,4\nabcdef,3,2,1,6,5,4\nxyz,3,1,2',
          output: 'ehlol\ncbafed\nzxy',
          explanation:
            '1-based index mapping: "xyz" with 3,1,2 yields "zxy" (lowercase preserved as in original string).',
        },
      ],
      reference_solution: `with open('input.txt', 'r') as f:\n    for line in f:\n        line = line.strip()\n        if not line:\n            continue\n        parts = line.split(',')\n        word = parts[0]\n        indices = [int(x) for x in parts[1:]]\n        print(''.join(word[i - 1] for i in indices))\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: 'hello,2,1,3,5,4\nabcdef,3,2,1,6,5,4\nxyz,3,1,2\n',
          expected_output: 'ehlol\ncbafed\nzxy',
        },
        {
          is_sample: true,
          input_data: 'python,6,5,4,3,2,1\ncode,2,4,1,3\n',
          expected_output: 'nohtyp\noecd',
        },
        {
          is_sample: false,
          input_data: 'a,1\nab,2,1\nabc,2,3,1\n',
          expected_output: 'a\nba\nbca',
        },
        {
          is_sample: false,
          input_data: 'Sundarbans,10,1,2,3,4,5,6,7,8,9\nOPPE,4,3,2,1\n',
          expected_output: 'sSundarban\nEPPO',
        },
        {
          is_sample: false,
          input_data: 'data,4,1,2,3\nscience,7,6,5,4,3,2,1\n',
          expected_output: 'adat\necneics',
        },
        {
          is_sample: false,
          input_data: 'mirror,1,6,2,5,3,4\nrepeat,1,1,2,2\n',
          expected_output: 'mriorr\nrree',
        },
      ],
    },
  ],
};

export const SET_2_MAY_2025 = {
  set_number: 2,
  slug: 'oppe-set-2-may-2025',
  title: 'Set 2: May 2025 OPPE',
  subtitle: 'Strings, Lists & Sales Analysis (Original Paper)',
  source_label: 'IITM BS OPPE — May 2025 Pattern',
  description:
    'Official May 2025 Python OPPE structure covering basic conditional & string functions, reversed squares, filtered last-character word building, sales data analysis, and cumulative k-th vowel file transformation.',
  duration_minutes: 120,
  total_marks: 100,
  questions: [
    // ── Section 1 (3 basic function-type questions) ──────────────────────────
    {
      section: 1,
      question_number: 1,
      order_index: 1,
      slug: 's2-multiple-of-5-not-3',
      title: 'Check If Multiple of 5 Not 3',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'is_multiple_of_5_not_3',
      description: [
        'Write a function `is_multiple_of_5_not_3` that checks whether a given integer is a multiple of 5 but not a multiple of 3.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, you just have to complete the required function definition.',
        '',
        'For example:',
        '- `10` is a multiple of 5 but not of 3.',
        '- `25` is a multiple of 5 but not of 3.',
        '- `-50` is a multiple of 5 but not of 3.',
        '- `15` is a multiple of 5 and also a multiple of 3, so it should not be considered.',
        '- `9` is not a multiple of 5.',
        '- `12` is not a multiple of 5.',
      ].join('\n'),
      input_format: 'A single integer `n`.',
      output_format: 'Return a boolean (`True` or `False`).',
      constraints: ['-10^9 <= n <= 10^9', '0 is divisible by both 5 and 3, so return False.'],
      starter_code: `def is_multiple_of_5_not_3(n):\n    # Write your solution here\n    pass\n`,
      examples: [
        { input: 'is_multiple_of_5_not_3(10)', output: 'True' },
        { input: 'is_multiple_of_5_not_3(-50)', output: 'True' },
        { input: 'is_multiple_of_5_not_3(15)', output: 'False' },
      ],
      reference_solution: `def is_multiple_of_5_not_3(n):\n    return n % 5 == 0 and n % 3 != 0\n`,
      test_cases: [
        { is_sample: true, input_data: { args: [10] }, expected_output: true },
        { is_sample: true, input_data: { args: [15] }, expected_output: false },
        { is_sample: false, input_data: { args: [25] }, expected_output: true },
        { is_sample: false, input_data: { args: [-50] }, expected_output: true },
        { is_sample: false, input_data: { args: [9] }, expected_output: false },
        { is_sample: false, input_data: { args: [12] }, expected_output: false },
        { is_sample: false, input_data: { args: [0] }, expected_output: false },
        { is_sample: false, input_data: { args: [-30] }, expected_output: false },
        { is_sample: false, input_data: { args: [100] }, expected_output: true },
        { is_sample: false, input_data: { args: [7] }, expected_output: false },
      ],
    },
    {
      section: 1,
      question_number: 2,
      order_index: 2,
      slug: 's2-starts-with-greeting',
      title: 'Check For Greeting Prefix',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'starts_with_greeting',
      description: [
        'Write a function `starts_with_greeting(s)` that takes a string `s` and checks whether it starts with `"Hello "` or `"Hi "`.',
        'The function should return `True` if the string has the specified prefix; otherwise, it should return `False`. Note the space after the greeting.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, you just have to complete the required function definition.',
      ].join('\n'),
      input_format: 'A single string `s`.',
      output_format: 'Return a boolean (`True` or `False`).',
      constraints: ['Prefix check is case-sensitive and requires a trailing space after Hello or Hi.'],
      starter_code: `def starts_with_greeting(s):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input: 'starts_with_greeting("Hello World")',
          output: 'True',
          explanation: 'The string starts with "Hello ".',
        },
        {
          input: 'starts_with_greeting("Hi There")',
          output: 'True',
          explanation: 'The string starts with "Hi ".',
        },
        {
          input: 'starts_with_greeting("Greetings Earthling")',
          output: 'False',
          explanation: 'Does not start with "Hello " or "Hi ".',
        },
        {
          input: 'starts_with_greeting("HelloWorld")',
          output: 'False',
          explanation: 'Does not have a space after "Hello".',
        },
      ],
      reference_solution: `def starts_with_greeting(s):\n    return s.startswith(('Hello ', 'Hi '))\n`,
      test_cases: [
        { is_sample: true, input_data: { args: ['Hello World'] }, expected_output: true },
        { is_sample: true, input_data: { args: ['Hi There'] }, expected_output: true },
        { is_sample: true, input_data: { args: ['HelloWorld'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['Greetings Earthling'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['hello world'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['hi there'] }, expected_output: false },
        { is_sample: false, input_data: { args: ['Hi '] }, expected_output: true },
        { is_sample: false, input_data: { args: ['Hello '] }, expected_output: true },
        { is_sample: false, input_data: { args: ['Hi!'] }, expected_output: false },
        { is_sample: false, input_data: { args: [''] }, expected_output: false },
      ],
    },
    {
      section: 1,
      question_number: 3,
      order_index: 3,
      slug: 's2-first-and-last-two-chars',
      title: 'Combine First and Last Two Chars of a String',
      question_type: 'function',
      difficulty: 'easy',
      marks: 10,
      function_name: 'combine_first_and_last_two',
      description: [
        'Given a string `s`, create and return a new string made of the first two and last two characters from the original string.',
        '',
        'If the string length is less than four, return an empty string.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, just complete the required function definition.',
      ].join('\n'),
      input_format: 'A single string `s`.',
      output_format: 'Return the combined string, or `""` if `len(s) < 4`.',
      constraints: ['Preserve original character casing.'],
      starter_code: `def combine_first_and_last_two(s):\n    # Write your solution here\n    pass\n`,
      examples: [
        {
          input: 'combine_first_and_last_two("Programming")',
          output: '"Prng"',
          explanation: 'First two chars are "Pr" and last two are "ng".',
        },
        {
          input: 'combine_first_and_last_two("Hi")',
          output: '""',
          explanation: 'Length is less than 4.',
        },
      ],
      reference_solution: `def combine_first_and_last_two(s):\n    if len(s) < 4:\n        return ''\n    return s[:2] + s[-2:]\n`,
      test_cases: [
        { is_sample: true, input_data: { args: ['Programming'] }, expected_output: 'Prng' },
        { is_sample: true, input_data: { args: ['Hi'] }, expected_output: '' },
        { is_sample: false, input_data: { args: ['Code'] }, expected_output: 'Code' },
        { is_sample: false, input_data: { args: ['abc'] }, expected_output: '' },
        { is_sample: false, input_data: { args: [''] }, expected_output: '' },
        { is_sample: false, input_data: { args: ['Sundarbans'] }, expected_output: 'Suns' },
        { is_sample: false, input_data: { args: ['123456'] }, expected_output: '1256' },
      ],
    },

    // ── Section 2 (2 intermediate questions) ─────────────────────────────────
    {
      section: 2,
      question_number: 1,
      order_index: 4,
      slug: 's2-reversed-squares',
      title: 'Reversed Squares of List Elements',
      question_type: 'function',
      difficulty: 'medium',
      marks: 20,
      function_name: 'reversed_squares',
      description: [
        'Write a function `reversed_squares` that takes a list of numbers `l` and returns a new list containing the squares of the elements in reverse order.',
        '',
        '**NOTE:** This is a function type question. You don\'t have to take input or print the output; you just have to complete the required function definition and return the new list.',
      ].join('\n'),
      input_format: 'A list of integers or floats `l`.',
      output_format: 'Return a new list with the squares of elements in reverse order.',
      constraints: ['Do not mutate the input list `l`.'],
      starter_code: `def reversed_squares(l):\n    # Write your solution here\n    pass\n`,
      examples: [
        { input: 'reversed_squares([1, 2, 3, 4, 5])', output: '[25, 16, 9, 4, 1]' },
        { input: 'reversed_squares([10, 2])', output: '[4, 100]' },
      ],
      reference_solution: `def reversed_squares(l):\n    return [x * x for x in reversed(l)]\n`,
      test_cases: [
        { is_sample: true, input_data: { args: [[1, 2, 3, 4, 5]] }, expected_output: [25, 16, 9, 4, 1] },
        { is_sample: true, input_data: { args: [[10, 2]] }, expected_output: [4, 100] },
        { is_sample: false, input_data: { args: [[]] }, expected_output: [] },
        { is_sample: false, input_data: { args: [[-3, 0, 4]] }, expected_output: [16, 0, 9] },
        { is_sample: false, input_data: { args: [[7]] }, expected_output: [49] },
        { is_sample: false, input_data: { args: [[1.5, -2.0]] }, expected_output: [4.0, 2.25] },
      ],
    },
    {
      section: 2,
      question_number: 2,
      order_index: 5,
      slug: 's2-last-char-word-builder',
      title: 'Make Word Using Last Characters of Words with Minimum Length and Starting Character',
      question_type: 'stdin_stdout',
      difficulty: 'medium',
      marks: 20,
      function_name: null,
      description: [
        'Given a minimum length `l` and a character `c`, consider only those words that have at least `l` characters and start with the character `c` (case-sensitive).',
        'From each selected word take its last character and concatenate them in the order the words appear in the input.',
        'Output the resulting word. If no word satisfies the criteria, output an empty line.',
      ].join('\n'),
      input_format:
        'The first line contains an integer `l` (the minimum required length) and a single character `c` (the required starting letter), separated by a space.\nThe second line contains an integer `n`, the number of words that follow.\nEach of the next `n` lines contains one word.',
      output_format:
        'A single line containing the concatenation of the last characters of all qualifying words (or an empty line if there are none).',
      constraints: ['1 <= l <= 50', '0 <= n <= 500', 'Starting character match is case-sensitive.'],
      starter_code: `# Read l, c, n and the n words from standard input\n`,
      examples: [
        {
          input: '3 a\n5\napple\nant\nbanana\nanchor\ncat',
          output: 'etr',
          explanation:
            'apple, ant and anchor satisfy the conditions; their last characters are e, t and r, forming etr.',
        },
        {
          input: '5 z\n3\nzero\nzen\napple',
          output: '',
          explanation: 'No word starts with z and has length >= 5.',
        },
      ],
      reference_solution: `parts = input().split()\nl = int(parts[0])\nc = parts[1]\nn = int(input())\nres = []\nfor _ in range(n):\n    w = input().strip()\n    if len(w) >= l and w.startswith(c):\n        res.append(w[-1])\nprint(''.join(res))\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: '3 a\n5\napple\nant\nbanana\nanchor\ncat\n',
          expected_output: 'etr',
        },
        {
          is_sample: true,
          input_data: '5 z\n3\nzero\nzen\napple\n',
          expected_output: '',
        },
        {
          is_sample: false,
          input_data: '4 A\n4\nAlpha\nalpha\nApex\nAnt\n',
          expected_output: 'ax',
        },
        {
          is_sample: false,
          input_data: '1 p\n4\npython\npro\npi\nperl\n',
          expected_output: 'noil',
        },
        {
          is_sample: false,
          input_data: '6 s\n5\nsundarbans\nshort\nscience\nschool\nsun\n',
          expected_output: 'sel',
        },
        {
          is_sample: false,
          input_data: '2 b\n0\n',
          expected_output: '',
        },
      ],
    },

    // ── Section 3 (2 advanced questions) ─────────────────────────────────────
    {
      section: 3,
      question_number: 1,
      order_index: 6,
      slug: 's2-sales-data-analysis',
      title: 'Sales Data Analysis',
      question_type: 'function',
      difficulty: 'hard',
      marks: 15,
      function_name: 'analyse_sales_data',
      description: [
        'You are provided with sales data represented as a list of dictionaries. Each dictionary contains the following keys:',
        '- `product_id` (`str`): The unique identifier for a product.',
        '- `units_sold` (`int`): The number of units sold in a transaction.',
        '- `revenue` (`int`): The revenue generated from that transaction.',
        '',
        'There will be multiple entries for the same `product_id`. Implement a function `analyse_sales_data(sales_data, task)` where `task` is one of the following strings:',
        '- `"total_revenue"`: Returns the total revenue over all transactions.',
        '- `"product_wise_total_units_and_revenue"`: Returns a dictionary with `product_id` as keys and a tuple `(total_units_sold, total_revenue)` as values.',
        '- `"top_selling_product"`: Returns the `product_id` of the product with the highest number of units sold. If there is a tie in units sold, return the product with the higher total revenue.',
        '- `"average_product_price"`: Returns a dictionary with `product_id` as keys and average price `(total_revenue / total_units_sold)` rounded to 2 decimal places.',
        '',
        '**NOTE:** This is a function type question, you don\'t have to take input or print the output, just complete the required function definition.',
      ].join('\n'),
      input_format: 'List of transaction dictionaries `sales_data` and string `task`.',
      output_format: 'Depends on `task` (int, str, or dict).',
      constraints: [
        'Function name must be exact: analyse_sales_data (British spelling).',
        'Each product has total units_sold > 0.',
      ],
      starter_code: `def analyse_sales_data(sales_data, task):\n    # Write your solution here\n    pass\n`,
      examples: [
        { input: 'analyse_sales_data(sales_data, "total_revenue")', output: '2500' },
        {
          input: 'analyse_sales_data(sales_data, "product_wise_total_units_and_revenue")',
          output: "{'P101': (120, 1000), 'P102': (30, 900), 'P103': (120, 600)}",
        },
        {
          input: 'analyse_sales_data(sales_data, "top_selling_product")',
          output: "'P101'",
          explanation: 'P101 and P103 tie on 120 units, P101 has higher revenue (1000 vs 600).',
        },
        {
          input: 'analyse_sales_data(sales_data, "average_product_price")',
          output: "{'P101': 8.33, 'P102': 30, 'P103': 5}",
        },
      ],
      reference_solution: `def analyse_sales_data(sales_data, task):\n    if task == 'total_revenue':\n        return sum(row['revenue'] for row in sales_data)\n    agg = {}\n    for row in sales_data:\n        pid = row['product_id']\n        u, r = agg.get(pid, (0, 0))\n        agg[pid] = (u + row['units_sold'], r + row['revenue'])\n    if task == 'product_wise_total_units_and_revenue':\n        return agg\n    if task == 'top_selling_product':\n        return max(agg.items(), key=lambda item: (item[1][0], item[1][1]))[0]\n    if task == 'average_product_price':\n        return {pid: round(r / u, 2) for pid, (u, r) in agg.items()}\n    raise ValueError(f'Unknown task: {task}')\n`,
      test_cases: (() => {
        const sampleSales = [
          { product_id: 'P101', units_sold: 50, revenue: 400 },
          { product_id: 'P102', units_sold: 30, revenue: 900 },
          { product_id: 'P101', units_sold: 70, revenue: 600 },
          { product_id: 'P103', units_sold: 120, revenue: 600 },
        ];
        const hiddenSales = [
          { product_id: 'A1', units_sold: 15, revenue: 450 },
          { product_id: 'B2', units_sold: 20, revenue: 300 },
          { product_id: 'A1', units_sold: 25, revenue: 750 },
          { product_id: 'C3', units_sold: 40, revenue: 1500 },
          { product_id: 'B2', units_sold: 10, revenue: 170 },
        ];
        return [
          {
            is_sample: true,
            input_data: { args: [sampleSales, 'total_revenue'] },
            expected_output: 2500,
          },
          {
            is_sample: true,
            input_data: { args: [sampleSales, 'top_selling_product'] },
            expected_output: 'P101',
          },
          {
            is_sample: false,
            input_data: { args: [sampleSales, 'product_wise_total_units_and_revenue'] },
            expected_output: {
              P101: { __type__: 'tuple', value: [120, 1000] },
              P102: { __type__: 'tuple', value: [30, 900] },
              P103: { __type__: 'tuple', value: [120, 600] },
            },
          },
          {
            is_sample: false,
            input_data: { args: [sampleSales, 'average_product_price'] },
            expected_output: { P101: 8.33, P102: 30.0, P103: 5.0 },
          },
          {
            is_sample: false,
            input_data: { args: [hiddenSales, 'total_revenue'] },
            expected_output: 3170,
          },
          {
            is_sample: false,
            input_data: { args: [hiddenSales, 'top_selling_product'] },
            expected_output: 'C3',
          },
          {
            is_sample: false,
            input_data: { args: [hiddenSales, 'product_wise_total_units_and_revenue'] },
            expected_output: {
              A1: { __type__: 'tuple', value: [40, 1200] },
              B2: { __type__: 'tuple', value: [30, 470] },
              C3: { __type__: 'tuple', value: [40, 1500] },
            },
          },
          {
            is_sample: false,
            input_data: { args: [hiddenSales, 'average_product_price'] },
            expected_output: { A1: 30.0, B2: 15.67, C3: 37.5 },
          },
        ];
      })(),
    },
    {
      section: 3,
      question_number: 2,
      order_index: 7,
      slug: 's2-uppercase-kth-vowel',
      title: 'Uppercase Every k-th Vowel and Lowercase Other Vowels in a File',
      question_type: 'file_in_stdout',
      difficulty: 'hard',
      marks: 15,
      function_name: null,
      file_name: 'input.txt',
      description: [
        'Write a program that uppercases every `k`-th vowel in a text file and lowercases other vowels. Vowels are `a, e, i, o, u` and the check should be case-insensitive. The case of consonants should be unchanged.',
        '',
        '- Assume `k` is a positive integer.',
        '- The first line of the file contains the integer `k`.',
        '- Subsequent lines of the file contain the text.',
        '- The vowel count is cumulative across the entire text. For example, if `k = 3`, the 3rd, 6th, 9th, etc., vowels found in the file should be uppercased, regardless of which line they are on.',
        '',
        '**NOTE:** This is a file-in-stdout type question where the input is read from the file (`input.txt`, also passed as `sys.argv[1]`) and the output is printed in the standard output.',
      ].join('\n'),
      input_format:
        'Line 1 of `input.txt` is positive integer `k`. Subsequent lines contain the text to transform.',
      output_format: 'Print the transformed text lines to standard output.',
      constraints: ['k >= 1', 'Do not alter consonants, digits, whitespace, or punctuation.'],
      starter_code: `# This is a file-in-stdout question.\n# The input file is available as 'input.txt' (and sys.argv[1]).\nwith open('input.txt', 'r') as f:\n    lines = f.read().splitlines()\n\n# Transform vowels and print lines\n`,
      examples: [
        {
          input: '3\nThis is a sample text.\nit has many vowels.\nevery third one becomes uppercase.',
          output: 'This is A sample tExt.\nit has mAny vowels.\nEvery third One becOmes uppErcase.',
        },
        {
          input: '2\nAEIOU\nhello',
          output: 'aEiOu\nhEllo',
        },
      ],
      reference_solution: `with open('input.txt', 'r') as f:\n    content = f.read().splitlines()\n\nk = int(content[0].strip())\ntext_lines = content[1:]\nvowels = set('aeiouAEIOU')\ncount = 0\nfor line in text_lines:\n    out = []\n    for ch in line:\n        if ch in vowels:\n            count += 1\n            out.append(ch.upper() if count % k == 0 else ch.lower())\n        else:\n            out.append(ch)\n    print(''.join(out))\n`,
      test_cases: [
        {
          is_sample: true,
          input_data: '3\nThis is a sample text.\nit has many vowels.\nevery third one becomes uppercase.\n',
          expected_output: 'This is A sample tExt.\nit has mAny vowels.\nEvery third One becOmes uppErcase.',
        },
        {
          is_sample: true,
          input_data: '2\nAEIOU\nhello\n',
          expected_output: 'aEiOu\nhEllo',
        },
        {
          is_sample: false,
          input_data: '1\nPython Programming\nIIT Madras\n',
          expected_output: 'PythOn PrOgrAmmIng\nIIT MAdrAs',
        },
        {
          is_sample: false,
          input_data: '4\nEducation is a Gift!\nOpen Source Rocks.\n',
          expected_output: 'educatIon is a GIft!\nopen SoUrce Rocks.',
        },
        {
          is_sample: false,
          input_data: '5\nrhythm\nsky\nfly\n',
          expected_output: 'rhythm\nsky\nfly',
        },
        {
          is_sample: false,
          input_data: '2\nBAnAnA\nOrAngE\n',
          expected_output: 'BanAna\nOrangE',
        },
      ],
    },
  ],
};
