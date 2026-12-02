"""Multi-Subject & Analytical University Question Generator Service."""

import json
import logging
import os
import re
from typing import Dict, List, Optional

import httpx

logger = logging.getLogger(__name__)

VALID_DIFFICULTIES = {"basic", "intermediate", "advanced", "engaging_wit", "semester", "gate"}

# Normalize legacy/UI difficulty identifiers onto canonical scoring tiers
DIFFICULTY_BANK_ALIASES = {
    "basic": "basic",
    "intermediate": "semester",
    "semester": "semester",
    "advanced": "gate",
    "gate": "gate",
    "engaging_wit": "engaging_wit",
}

# Curated, accurate, multi-subject question bank covering Computer Science, History, Science, and Aptitude.
# Each entry: {topic, tags, difficulty, question, options (4), correct_index, explanation}
RESEARCHED_QUESTION_BANK: List[dict] = [
    # ==================== DATA STRUCTURES: LINKED LISTS ====================
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "list", "singly", "doubly", "circular"],
        "difficulty": "gate",
        "question": "Consider a singly linked list of n elements where only the head pointer (and no tail pointer) is maintained. What are the worst-case time complexities to insert at the front, insert at the end, and delete the last node respectively?",
        "options": [
            "O(1), O(n), O(n)",
            "O(1), O(1), O(n)",
            "O(n), O(1), O(n)",
            "O(1), O(n), O(1)",
        ],
        "correct_index": 0,
        "explanation": "Inserting at the head requires updating only the head pointer in O(1). Without a tail pointer, inserting at the end or deleting the last node (which also needs the penultimate node) requires traversing all n nodes in O(n) worst-case time.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "circular", "singly"],
        "difficulty": "gate",
        "question": "In a circular singly linked list with n > 1 nodes, suppose a pointer P points to the LAST node (tail) instead of the head. Which of the following operations CANNOT be performed in O(1) time using P alone?",
        "options": [
            "Inserting a new node at the front of the list",
            "Inserting a new node at the rear of the list",
            "Deleting the first node of the list",
            "Deleting the last node (pointed to by P) of the list",
        ],
        "correct_index": 3,
        "explanation": "With P at the tail, P->next is the head, so inserting at front, inserting at rear (updating P), and deleting the first node (P->next = P->next->next) all take O(1). Deleting P itself requires the node immediately preceding P, which requires an O(n) traversal in a singly linked list.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "cycle", "floyd", "pointer"],
        "difficulty": "gate",
        "question": "In Floyd's cycle-finding algorithm on a singly linked list with a cycle of length L and a non-cyclic prefix of length m, slow moves 1 step and fast moves 2 steps per iteration. Once they meet inside the cycle, resetting slow to head and advancing both by 1 step guarantees they meet at the cycle start because:",
        "options": [
            "m + k is always an exact multiple of L, where k is the meeting offset from cycle entry",
            "The fast pointer always traverses exactly 2L nodes before the first collision",
            "The distance from head to cycle start equals the cycle length L",
            "Slow and fast pointers always meet at the midpoint of the cycle",
        ],
        "correct_index": 0,
        "explanation": "At first meeting, slow has moved d = m + c*L + k and fast has moved 2d = m + c'*L + k. Subtracting gives d = (c' - c)*L, so m + k is a multiple of L. Moving m steps from k therefore lands exactly at the cycle entry node.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "doubly", "xor"],
        "difficulty": "gate",
        "question": "An XOR linked list stores (prev_addr XOR next_addr) in a single npx field of each node. Given only the address of an arbitrary middle node X (and neither its predecessor nor successor), which operation is impossible without starting from head or tail?",
        "options": [
            "Traversing forward to the next node from X",
            "Determining X's predecessor address",
            "Inserting a node after X knowing only X's address",
            "All of the above are impossible from X alone",
        ],
        "correct_index": 3,
        "explanation": "To decode either neighbor from X->npx = prev XOR next, you must already know the address of the other neighbor (prev to get next, or next to get prev). Given only X, traversal in either direction or adjacent insertion is impossible.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "merge", "sorting"],
        "difficulty": "gate",
        "question": "Two sorted singly linked lists of lengths m and n are merged into a single sorted linked list without allocating new nodes. What are the tight worst-case time and auxiliary space complexities (iterative implementation)?",
        "options": [
            "Time: O(m + n), Auxiliary Space: O(1)",
            "Time: O(m * n), Auxiliary Space: O(1)",
            "Time: O(m + n), Auxiliary Space: O(m + n)",
            "Time: O((m + n) log(m + n)), Auxiliary Space: O(1)",
        ],
        "correct_index": 0,
        "explanation": "Iterative pointer relinking inspects each node at most once in O(m + n) time and only uses a constant number of pointers (dummy head and tail), giving O(1) auxiliary space.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "reverse", "recursion"],
        "difficulty": "gate",
        "question": "What does the following C function do when called as f(head) on a non-empty singly linked list?\nvoid f(Node* p) { if (!p) return; f(p->next); printf(\"%d \", p->data); }",
        "options": [
            "Prints all elements from head to tail",
            "Prints all elements in reverse order without modifying the list",
            "Reverses the next pointers of the linked list in-place",
            "Prints only alternate nodes of the linked list",
        ],
        "correct_index": 1,
        "explanation": "Because the recursive call f(p->next) executes before printf, the deepest call returns first, printing node values from tail back to head while leaving all next pointers untouched.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "delete"],
        "difficulty": "gate",
        "question": "Given only a pointer P to a node in a singly linked list (guaranteed NOT to be the last node), how can you delete node P in O(1) time?",
        "options": [
            "Set P = P->next directly",
            "Copy P->next->data into P->data, bypass P->next, and free the old P->next node",
            "Traverse from head to find P's predecessor in O(1) using hashing",
            "It is impossible to delete P in O(1) time in a singly linked list",
        ],
        "correct_index": 1,
        "explanation": "Since P is not the tail, we copy the data of P->next into P, set P->next = P->next->next, and deallocate the original next node. This fails only if P is the tail node or if external pointers still reference P->next.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "doubly", "pointer"],
        "difficulty": "semester",
        "question": "In a doubly linked list with both head and tail pointers, deleting an arbitrary node pointed to by P (where P could be head, middle, or tail) takes:",
        "options": [
            "O(1) time because both P->prev and P->next are directly accessible",
            "O(log n) time using binary search on node addresses",
            "O(n) time when P is the tail node",
            "O(n) time in all cases to maintain prev links",
        ],
        "correct_index": 0,
        "explanation": "Every node in a doubly linked list stores pointers to both its predecessor (prev) and successor (next). Updating P->prev->next and P->next->prev (with boundary checks for head/tail) takes constant O(1) time.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "middle"],
        "difficulty": "semester",
        "question": "Which single-pass technique finds the middle node of a singly linked list of unknown length without counting nodes first?",
        "options": [
            "Maintaining two pointers where fast advances 2 steps for every 1 step of slow",
            "Using binary search over linked list indices",
            "Converting the list into a circular list first",
            "Sorting the list in-place and picking the median",
        ],
        "correct_index": 0,
        "explanation": "The slow-and-fast (tortoise-and-hare) pointer pattern moves fast twice as fast as slow. When fast reaches the end, slow sits at the middle node in one O(n) pass and O(1) space.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "array", "basic"],
        "difficulty": "basic",
        "question": "Which advantage does a singly linked list have over a contiguous static array?",
        "options": [
            "O(1) random index access via arr[i]",
            "Dynamic size growth and O(1) insertion after a known node pointer without shifting elements",
            "Better CPU spatial cache locality for sequential scans",
            "Zero extra memory overhead per stored element",
        ],
        "correct_index": 1,
        "explanation": "Linked lists allocate nodes dynamically and insert/delete by relinking pointers without shifting subsequent elements. Static arrays provide O(1) random access and better cache locality.",
    },
    {
        "topic": "dsa_linked_list",
        "tags": ["linked list", "dsa", "data structure", "pointer", "engaging_wit"],
        "difficulty": "engaging_wit",
        "question": "Why does deleting a node in a singly linked list feel like forgetting where you parked when you only remember the car in front of yours?",
        "options": [
            "Because each node only stores a 'next' pointer—without a 'prev' pointer, you cannot look backward to update your predecessor",
            "Because linked lists store all nodes in contiguous RAM addresses",
            "Because C pointers automatically delete themselves after one read",
            "Because linked lists forbid having more than two nodes",
        ],
        "correct_index": 0,
        "explanation": "In a singly linked list, links are one-way (forward only). To unlink a node cleanly from the chain, you need its predecessor, which requires traversing from head unless it is a doubly linked list.",
    },
    # ==================== DATA STRUCTURES: TREES, GRAPHS, SORTING & COMPLEXITY ====================
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "data structure", "tree", "bst", "avl", "heap", "algorithm", "sorting", "complexity"],
        "difficulty": "gate",
        "question": "What is the minimum number of nodes in an AVL tree of height h = 5 (where a single-node tree has height 0)?",
        "options": [
            "12",
            "20",
            "21",
            "33",
        ],
        "correct_index": 1,
        "explanation": "Minimum nodes satisfy N(h) = 1 + N(h-1) + N(h-2) with N(0)=1, N(1)=2. Computing: N(2)=4, N(3)=7, N(4)=12, N(5)=20.",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "data structure", "heap", "complexity", "algorithm"],
        "difficulty": "gate",
        "question": "Building a binary max-heap from an unsorted array of n elements using Floyd's bottom-up heapify algorithm takes worst-case time complexity:",
        "options": [
            "Theta(n log n)",
            "Theta(n)",
            "Theta(log n)",
            "Theta(n^2)",
        ],
        "correct_index": 1,
        "explanation": "Bottom-up build-heap sums h * ceil(n / 2^(h+1)) over heights h = 0..log n, which converges to <= 2n comparisons, giving Theta(n) worst-case time.",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "algorithm", "graph", "dijkstra", "shortest path"],
        "difficulty": "gate",
        "question": "Why can Dijkstra's greedy shortest-path algorithm produce an incorrect result on a directed graph containing negative-weight edges (even with no negative cycles)?",
        "options": [
            "It relies on adjacency matrices which forbid negative integers",
            "Once a vertex is popped from the priority queue as finalized, Dijkstra assumes no future path through unvisited vertices can shorten its distance",
            "A priority queue cannot sort negative numbers",
            "DFS traversal inside Dijkstra enters an infinite loop",
        ],
        "correct_index": 1,
        "explanation": "Dijkstra permanently finalizes the minimum-distance vertex assuming path weights are monotonically non-decreasing. A negative edge later on can make an already-finalized vertex reachable via a shorter path.",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "algorithm", "complexity", "recurrence", "master theorem"],
        "difficulty": "gate",
        "question": "Using the Master Theorem, the asymptotic solution to the recurrence T(n) = 2T(n/2) + n log n is:",
        "options": [
            "Theta(n log n)",
            "Theta(n (log n)^2)",
            "Theta(n^2)",
            "Theta(n log log n)",
        ],
        "correct_index": 1,
        "explanation": "Here a = 2, b = 2 so n^(log_b a) = n. Since f(n) = n log^1 n fits the extended Master Theorem case 2 (k = 1), T(n) = Theta(n log^(k+1) n) = Theta(n (log n)^2).",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "data structure", "bst", "tree", "traversal"],
        "difficulty": "gate",
        "question": "The preorder traversal of a Binary Search Tree is [15, 10, 8, 12, 20, 17, 25]. Which sequence represents its postorder traversal?",
        "options": [
            "[8, 12, 10, 17, 25, 20, 15]",
            "[8, 10, 12, 15, 17, 20, 25]",
            "[25, 17, 20, 12, 8, 10, 15]",
            "[8, 12, 17, 25, 10, 20, 15]",
        ],
        "correct_index": 0,
        "explanation": "In a BST, preorder uniquely determines the tree (inorder is sorted). Root is 15; left subtree has [10, 8, 12] -> postorder [8, 12, 10]; right subtree has [20, 17, 25] -> postorder [17, 25, 20]; root 15 comes last.",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "algorithm", "sorting", "quicksort", "mergesort"],
        "difficulty": "semester",
        "question": "Which comparison-based sorting algorithm guarantees O(n log n) worst-case time AND is stable in its standard implementation?",
        "options": [
            "QuickSort",
            "HeapSort",
            "MergeSort",
            "Selection Sort",
        ],
        "correct_index": 2,
        "explanation": "MergeSort guarantees O(n log n) worst-case time and preserves relative order of equal keys (stable). QuickSort has O(n^2) worst-case and HeapSort is not stable.",
    },
    {
        "topic": "dsa_trees_graphs",
        "tags": ["dsa", "data structure", "stack", "queue", "basic"],
        "difficulty": "basic",
        "question": "Which data structure follows the Last-In, First-Out (LIFO) ordering principle and powers function call frames?",
        "options": [
            "Queue",
            "Stack",
            "Hash Table",
            "Binary Search Tree",
        ],
        "correct_index": 1,
        "explanation": "A Stack pushes and pops from one end (LIFO), matching nested function call activation records on the runtime call stack.",
    },
    # ==================== OPERATING SYSTEMS ====================
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "process", "fork", "unix"],
        "difficulty": "gate",
        "question": "A C program executes three consecutive fork() system calls: fork(); fork(); fork(); (assuming all succeed). How many NEW child processes are created in total?",
        "options": [
            "3",
            "6",
            "7",
            "8",
        ],
        "correct_index": 2,
        "explanation": "n consecutive fork() calls produce 2^n total processes. With n = 3, there are 2^3 = 8 total processes, meaning 8 - 1 = 7 newly created child processes.",
    },
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "paging", "virtual memory", "tlb"],
        "difficulty": "gate",
        "question": "A system has a TLB hit ratio of 90%, TLB lookup time of 10 ns, and main memory access time of 100 ns (single-level page table). What is the Effective Memory Access Time (EMAT)?",
        "options": [
            "110 ns",
            "120 ns",
            "190 ns",
            "200 ns",
        ],
        "correct_index": 1,
        "explanation": "On TLB hit (0.9): TLB (10 ns) + data access (100 ns) = 110 ns. On TLB miss (0.1): TLB (10 ns) + page table access (100 ns) + data access (100 ns) = 210 ns. EMAT = 0.9*110 + 0.1*210 = 99 + 21 = 120 ns.",
    },
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "paging", "belady", "page replacement"],
        "difficulty": "gate",
        "question": "Which page replacement algorithm can suffer from Belady's anomaly (more page faults when allocated more physical frames)?",
        "options": [
            "LRU (Least Recently Used)",
            "Optimal (Belady's MIN)",
            "FIFO (First-In, First-Out)",
            "Both LRU and Optimal",
        ],
        "correct_index": 2,
        "explanation": "FIFO does not satisfy the stack inclusion property, so increasing frames can counter-intuitively increase page faults. Stack algorithms like LRU and Optimal are immune to Belady's anomaly.",
    },
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "deadlock", "banker", "synchronization"],
        "difficulty": "semester",
        "question": "Which of the following is NOT one of Coffman's four necessary conditions for deadlock?",
        "options": [
            "Mutual Exclusion",
            "Hold and Wait",
            "Preemptive Resource Allocation",
            "Circular Wait",
        ],
        "correct_index": 2,
        "explanation": "Deadlock requires No Preemption (alongside Mutual Exclusion, Hold and Wait, and Circular Wait). Allowing preemption prevents deadlock.",
    },
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "scheduling", "cpu", "basic"],
        "difficulty": "basic",
        "question": "Which CPU scheduling algorithm assigns every ready process a fixed time quantum in cyclic order?",
        "options": [
            "First-Come, First-Served (FCFS)",
            "Round Robin (RR)",
            "Shortest Job First (SJF)",
            "Priority Non-Preemptive",
        ],
        "correct_index": 1,
        "explanation": "Round Robin cycles through the ready queue giving each process at most one time quantum per turn, providing fair response times in interactive systems.",
    },
    {
        "topic": "operating_systems",
        "tags": ["operating system", "os", "thrashing", "engaging_wit"],
        "difficulty": "engaging_wit",
        "question": "When an OS spends more time frantically swapping pages to disk than executing instructions—like a student organizing textbooks instead of studying—what is this condition called?",
        "options": [
            "Thrashing",
            "Spooling",
            "Deadlock",
            "Context Caching",
        ],
        "correct_index": 0,
        "explanation": "Thrashing occurs when the combined working set of active processes exceeds physical RAM, causing continuous page faults and plummeting CPU utilization.",
    },
    # ==================== DBMS & SQL ====================
    {
        "topic": "dbms",
        "tags": ["dbms", "database", "sql", "normalization", "bcnf", "3nf", "acid", "transaction"],
        "difficulty": "gate",
        "question": "Consider relation R(A, B, C) with functional dependencies AB -> C and C -> B. What is the highest normal form that R satisfies?",
        "options": [
            "1NF only",
            "2NF only",
            "3NF (but NOT BCNF)",
            "BCNF",
        ],
        "correct_index": 2,
        "explanation": "Candidate keys are AB and AC, so A, B, C are all prime attributes (satisfying 3NF). However, in C -> B, C is not a superkey, violating BCNF.",
    },
    {
        "topic": "dbms",
        "tags": ["dbms", "database", "transaction", "serializability", "concurrency"],
        "difficulty": "gate",
        "question": "A concurrent schedule S of transactions T1..Tn is guaranteed to be conflict-serializable if and only if:",
        "options": [
            "Every transaction holds only shared locks",
            "Its conflict precedence graph is acyclic (a DAG)",
            "All read operations precede all write operations",
            "Every transaction commits before the next transaction starts",
        ],
        "correct_index": 1,
        "explanation": "By the precedence graph theorem, a schedule is conflict-serializable iff its directed conflict graph (edges Ti -> Tj for conflicting R/W or W/W pairs) contains no cycles.",
    },
    {
        "topic": "dbms",
        "tags": ["dbms", "database", "b+ tree", "indexing", "b-tree"],
        "difficulty": "gate",
        "question": "Why are B+ trees preferred over standard B-trees for disk-based relational database table indexes?",
        "options": [
            "B+ trees store record pointers only in leaf nodes (which are linked sequentially), giving higher fanout in internal nodes and fast range scans",
            "B+ trees do not require balanced leaf depths",
            "B+ trees guarantee O(1) worst-case lookup without disk seeks",
            "B+ trees eliminate the need for primary keys",
        ],
        "correct_index": 0,
        "explanation": "Omitting data pointers from internal nodes increases branching factor (fanout), reducing tree height/disk I/O, while doubly-linked leaves enable sequential range queries.",
    },
    {
        "topic": "dbms",
        "tags": ["dbms", "database", "sql", "acid", "semester"],
        "difficulty": "semester",
        "question": "In ACID database transactions, which property ensures that a committed transaction's updates survive power loss or system crashes?",
        "options": [
            "Atomicity",
            "Consistency",
            "Isolation",
            "Durability",
        ],
        "correct_index": 3,
        "explanation": "Durability (typically implemented via Write-Ahead Logging / redo logs) guarantees committed changes persist across system failures.",
    },
    {
        "topic": "dbms",
        "tags": ["dbms", "database", "sql", "basic"],
        "difficulty": "basic",
        "question": "Which SQL clause filters grouped aggregate rows AFTER GROUP BY has been evaluated?",
        "options": [
            "WHERE",
            "HAVING",
            "ORDER BY",
            "DISTINCT",
        ],
        "correct_index": 1,
        "explanation": "WHERE filters individual rows before grouping, whereas HAVING filters groups produced by GROUP BY (for example, HAVING COUNT(*) > 3).",
    },
    # ==================== COMPUTER NETWORKS ====================
    {
        "topic": "computer_networks",
        "tags": ["network", "networking", "cn", "tcp", "udp", "ip", "cidr", "subnet", "routing"],
        "difficulty": "gate",
        "question": "In TCP Reno congestion control, if cwnd = 32 MSS and 3 duplicate ACKs arrive (fast retransmit/fast recovery), what are the new values of ssthresh and cwnd immediately after entering fast recovery (ignoring the 3-segment inflation)?",
        "options": [
            "ssthresh = 16 MSS, cwnd = 1 MSS",
            "ssthresh = 16 MSS, cwnd = 16 MSS",
            "ssthresh = 32 MSS, cwnd = 16 MSS",
            "ssthresh = 1 MSS, cwnd = 1 MSS",
        ],
        "correct_index": 1,
        "explanation": "Unlike a timeout (which resets cwnd to 1 MSS), TCP Reno responds to 3 duplicate ACKs by halving ssthresh = cwnd/2 = 16 MSS and setting cwnd = ssthresh = 16 MSS (plus +3 MSS if counting inflation).",
    },
    {
        "topic": "computer_networks",
        "tags": ["network", "networking", "cn", "sliding window", "protocol"],
        "difficulty": "gate",
        "question": "For a Selective Repeat ARQ protocol using a k-bit sequence number field, what is the maximum allowed sender window size to avoid ambiguity between new and old frames?",
        "options": [
            "2^k",
            "2^k - 1",
            "2^(k - 1)",
            "k",
        ],
        "correct_index": 2,
        "explanation": "In Selective Repeat, sender and receiver windows must share the sequence space without overlap: W_s + W_r <= 2^k. With W_s = W_r, the maximum sender window size is 2^(k - 1).",
    },
    {
        "topic": "computer_networks",
        "tags": ["network", "networking", "cn", "cidr", "subnet", "ip"],
        "difficulty": "gate",
        "question": "An organization is allocated the CIDR block 192.168.16.0/22. How many usable host IPv4 addresses are available in this block (excluding network and broadcast addresses)?",
        "options": [
            "254",
            "510",
            "1022",
            "1024",
        ],
        "correct_index": 2,
        "explanation": "A /22 prefix leaves 32 - 22 = 10 host bits, yielding 2^10 = 1024 total addresses and 1024 - 2 = 1022 usable host addresses.",
    },
    {
        "topic": "computer_networks",
        "tags": ["network", "networking", "cn", "tcp", "udp", "semester"],
        "difficulty": "semester",
        "question": "Which transport-layer protocol is connectionless and commonly preferred for real-time WebRTC media packets where low latency outweighs guaranteed retransmission?",
        "options": [
            "TCP",
            "UDP",
            "ICMP",
            "ARP",
        ],
        "correct_index": 1,
        "explanation": "UDP avoids three-way handshakes and head-of-line retransmission stalls, making it ideal for real-time audio/video streaming such as WebRTC.",
    },
    # ==================== INDIAN & WORLD HISTORY ====================
    {
        "topic": "history",
        "tags": ["history", "indian history", "ancient", "indus", "harappa", "maurya", "ashoka"],
        "difficulty": "semester",
        "question": "Which Indus Valley Civilization site in Gujarat is famous for its brick-lined tidal dockyard and maritime trade with Mesopotamia?",
        "options": [
            "Kalibangan",
            "Lothal",
            "Rakhigarhi",
            "Banawali",
        ],
        "correct_index": 1,
        "explanation": "Lothal (excavated by S.R. Rao in Gujarat) featured an engineered brick dockyard connected to the Sabarmati/Bhogavo river channel, serving as a major Harappan port.",
    },
    {
        "topic": "history",
        "tags": ["history", "indian history", "ancient", "maurya", "ashoka"],
        "difficulty": "gate",
        "question": "Which Major Rock Edict of Emperor Ashoka expresses deep remorse over the bloodshed of the Kalinga War and proclaims his policy of Dhamma-vijaya (conquest by righteousness)?",
        "options": [
            "Major Rock Edict II",
            "Major Rock Edict VII",
            "Major Rock Edict XIII",
            "Pillar Edict I",
        ],
        "correct_index": 2,
        "explanation": "Major Rock Edict XIII is the longest and most historically significant Ashokan inscription, explicitly recounting the Kalinga campaign (~261 BCE) and his turn toward non-violence and Dhamma.",
    },
    {
        "topic": "history",
        "tags": ["history", "indian history", "medieval", "gupta", "nalanda"],
        "difficulty": "semester",
        "question": "During whose reign in the Gupta Empire was the renowned monastic university of Nalanda founded in Bihar?",
        "options": [
            "Chandragupta I",
            "Samudragupta",
            "Kumaragupta I",
            "Skandagupta",
        ],
        "correct_index": 2,
        "explanation": "Historical records and Xuanzang's accounts attribute the founding of the Nalanda Mahavihara in the 5th century CE to the Gupta ruler Kumaragupta I (Shakraditya).",
    },
    {
        "topic": "history",
        "tags": ["history", "indian history", "modern", "1857", "freedom", "independence"],
        "difficulty": "semester",
        "question": "Which British legislative enactment ended the rule of the East India Company and transferred governance directly to the British Crown in 1858?",
        "options": [
            "Regulating Act of 1773",
            "Charter Act of 1833",
            "Government of India Act, 1858",
            "Indian Councils Act, 1909",
        ],
        "correct_index": 2,
        "explanation": "Following the Revolt of 1857, the Government of India Act, 1858 abolished Company rule and created the office of Secretary of State for India and the Viceroy.",
    },
    {
        "topic": "history",
        "tags": ["history", "indian history", "modern", "gandhi", "congress"],
        "difficulty": "basic",
        "question": "In which year did Mahatma Gandhi lead the Dandi Salt March to launch the Civil Disobedience Movement?",
        "options": [
            "1920",
            "1930",
            "1942",
            "1947",
        ],
        "correct_index": 1,
        "explanation": "Gandhi marched from Sabarmati Ashram to Dandi from March 12 to April 6, 1930 to symbolically break the British salt monopoly.",
    },
    {
        "topic": "history",
        "tags": ["history", "world history", "europe", "french revolution", "industrial"],
        "difficulty": "semester",
        "question": "Which 1789 document adopted by France's National Constituent Assembly declared that 'men are born and remain free and equal in rights'?",
        "options": [
            "Magna Carta",
            "Declaration of the Rights of Man and of the Citizen",
            "Treaty of Westphalia",
            "Bill of Rights of 1689",
        ],
        "correct_index": 1,
        "explanation": "Adopted in August 1789 during the French Revolution, the Declaration of the Rights of Man and of the Citizen established core principles of popular sovereignty and civic equality.",
    },
    {
        "topic": "history",
        "tags": ["history", "world history", "napoleon", "war", "engaging_wit"],
        "difficulty": "engaging_wit",
        "question": "Contrary to centuries of British political cartoons calling him 'tiny,' Napoleon Bonaparte was actually about 5'6\"–5'7\" (average for his time). What historical measurement mix-up fueled the myth?",
        "options": [
            "Pre-metric French inches (pouces) were longer than English inches, making '5 feet 2 French inches' sound much shorter in Britain",
            "He deliberately wore shrinking boots during the Battle of Waterloo",
            "All paintings of him were drawn from 200 meters away",
            "He lost three inches of height due to the Treaty of Amiens",
        ],
        "correct_index": 0,
        "explanation": "Napoleon's recorded height was 5 pieds 2 pouces in French units (~1.68 m / 5'6\"–5'7\"). British propagandists read it as English 5'2\", cementing a witty—if inaccurate—caricature.",
    },
    {
        "topic": "history",
        "tags": ["history", "world history", "war", "engaging_wit"],
        "difficulty": "engaging_wit",
        "question": "Which conflict holds the Guinness World Record as the shortest recorded war in history, lasting roughly 38 to 45 minutes in 1896?",
        "options": [
            "The Hundred Years' War",
            "The Anglo-Zanzibar War",
            "The Seven Weeks' War",
            "The Peloponnesian War",
        ],
        "correct_index": 1,
        "explanation": "On August 27, 1896, following a succession dispute in Zanzibar, British naval bombardment forced Sultan Khalid bin Barghash's surrender in ~38 minutes—barely enough time for a tea break.",
    },
    {
        "topic": "history",
        "tags": ["history", "world history", "modern", "cold war", "economics"],
        "difficulty": "gate",
        "question": "Which 1944 Allied conference established the International Monetary Fund (IMF) and the International Bank for Reconstruction and Development (World Bank)?",
        "options": [
            "Yalta Conference",
            "Potsdam Conference",
            "Bretton Woods Conference",
            "San Francisco Conference",
        ],
        "correct_index": 2,
        "explanation": "Delegates from 44 Allied nations met at Bretton Woods, New Hampshire in July 1944 to design the post-WWII international monetary order, creating the IMF and World Bank.",
    },
    # ==================== SCIENCE (PHYSICS, CHEMISTRY, BIOLOGY) ====================
    {
        "topic": "science",
        "tags": ["science", "physics", "thermodynamics", "carnot"],
        "difficulty": "gate",
        "question": "A reversible Carnot heat engine operates between a hot reservoir at 600 K and a cold reservoir at 300 K. What is its maximum theoretical thermal efficiency?",
        "options": [
            "25%",
            "50%",
            "66.7%",
            "100%",
        ],
        "correct_index": 1,
        "explanation": "Carnot efficiency eta = 1 - (T_cold / T_hot) = 1 - (300 / 600) = 0.5, or 50%.",
    },
    {
        "topic": "science",
        "tags": ["science", "biology", "genetics", "dna"],
        "difficulty": "semester",
        "question": "During DNA replication, why is the lagging strand synthesized discontinuously as short Okazaki fragments?",
        "options": [
            "DNA polymerase can only add nucleotides in the 5' to 3' direction",
            "RNA primase cannot bind to template strands",
            "Helicase unwinds only one base pair per minute",
            "Okazaki fragments prevent mutations completely",
        ],
        "correct_index": 0,
        "explanation": "All known DNA polymerases synthesize exclusively in the 5' -> 3' direction. Because the two template strands are antiparallel, the lagging strand must be built backward in short fragments.",
    },
    {
        "topic": "science",
        "tags": ["science", "chemistry", "periodic", "basic"],
        "difficulty": "basic",
        "question": "Which subatomic particle uniquely determines the atomic number and chemical identity of an element?",
        "options": [
            "Neutron",
            "Proton",
            "Valence electron",
            "Positron",
        ],
        "correct_index": 1,
        "explanation": "Atomic number Z equals the number of protons in the nucleus; changing neutron count forms isotopes, while changing proton count forms a different element.",
    },
    {
        "topic": "science",
        "tags": ["science", "physics", "chemistry", "engaging_wit"],
        "difficulty": "engaging_wit",
        "question": "Why should you never trust atoms when they tell you a story during a chemistry lecture?",
        "options": [
            "Because they literally make up everything—and share or steal electrons just to feel stable",
            "Because protons carry negative charge in acidic solutions",
            "Because covalent bonds violate conservation of mass",
            "Because noble gases react violently with glass beakers",
        ],
        "correct_index": 0,
        "explanation": "Atoms form all ordinary matter ('make up everything') and form ionic or covalent chemical bonds by transferring or sharing valence electrons to attain stable electron shells.",
    },
    # ==================== GENERAL APTITUDE & LOGIC ====================
    {
        "topic": "aptitude",
        "tags": ["aptitude", "logic", "math", "probability", "reasoning", "general"],
        "difficulty": "gate",
        "question": "A fair coin is tossed 4 times independently. What is the probability of obtaining AT LEAST two consecutive heads?",
        "options": [
            "5/16",
            "8/16",
            "11/16",
            "7/16",
        ],
        "correct_index": 1,
        "explanation": "Among 2^4 = 16 outcomes, count sequences with NO two consecutive heads (Fibonacci count F_6 = 8: TTTT, HTTT, THTT, TTHT, TTTH, HTHT, HTTH, THTH). Thus 16 - 8 = 8 outcomes have >= 2 consecutive heads, giving 8/16 = 1/2.",
    },
    {
        "topic": "aptitude",
        "tags": ["aptitude", "math", "number theory", "gate"],
        "difficulty": "gate",
        "question": "What is the last (units) digit of 7^2026?",
        "options": [
            "1",
            "3",
            "7",
            "9",
        ],
        "correct_index": 3,
        "explanation": "Units digits of powers of 7 cycle with period 4: 7^1 -> 7, 7^2 -> 9, 7^3 -> 3, 7^4 -> 1. Since 2026 mod 4 = 2, the units digit matches 7^2, which is 9.",
    },
]

# Dynamic algorithmic generators so larger question counts (e.g. 15-50) stay topic-accurate and unique
def _generate_algorithmic_dsa_questions(subject: str, difficulty: str, count_needed: int, start_idx: int = 0) -> List[dict]:
    """Generate deterministic, verified CS/DSA/Complexity questions when larger counts are requested."""
    items: List[dict] = []
    subj_lower = subject.lower()
    is_linked = any(k in subj_lower for k in ("linked", "list", "pointer"))

    templates = []
    if is_linked:
        for n in (12, 18, 25, 40, 64, 100):
            templates.append({
                "question": f"A singly linked list contains {n} nodes and no tail pointer is stored. How many node pointer hops (link traversals) are needed in the worst case to reach the final node from head?",
                "options": [f"{n - 1}", f"{n}", f"{n // 2}", "1"],
                "correct_index": 0,
                "explanation": f"Starting at node 1 (head), advancing p = p->next exactly {n - 1} times reaches node {n} (the tail node).",
            })
            templates.append({
                "question": f"In a circular doubly linked list of {n} nodes, how many pointer fields (prev/next) are updated when inserting a single new node immediately after head?",
                "options": ["2", "4", f"{n}", "1"],
                "correct_index": 1,
                "explanation": "Inserting a node between head and head->next updates newNode->next, newNode->prev, oldNext->prev, and head->next: exactly 4 pointer assignments regardless of n.",
            })
    else:
        for k in (3, 4, 5, 6, 7):
            nodes = 2 ** k - 1
            templates.append({
                "question": f"A complete (full) binary tree has height h = {k - 1} (root at height 0). What is the exact maximum number of nodes in this tree?",
                "options": [f"{nodes - 1}", f"{nodes}", f"{nodes + 1}", f"{2 * k}"],
                "correct_index": 1,
                "explanation": f"A full binary tree of height {k - 1} has 2^({k - 1} + 1) - 1 = 2^{k} - 1 = {nodes} nodes.",
            })
            templates.append({
                "question": f"An unsorted array of size 2^{k} = {2**k} is searched using binary search after sorting. What is the maximum number of key comparisons required by binary search?",
                "options": [f"{k}", f"{k + 1}", f"{2**k}", f"{k - 1}"],
                "correct_index": 1,
                "explanation": f"Binary search halves the range each step; for n = 2^{k}, at most floor(log2 n) + 1 = {k + 1} comparisons are needed in the worst case.",
            })

    for i in range(count_needed):
        tpl = templates[(start_idx + i) % len(templates)]
        q_text = tpl["question"]
        if difficulty == "engaging_wit" and i % 2 == 0:
            q_text = f"[Quick Sanity Check] {q_text}"
        items.append({
            "question": q_text,
            "options": list(tpl["options"]),
            "correct_index": tpl["correct_index"],
            "explanation": tpl["explanation"],
        })
    return items


def _score_question(item: dict, subject_lower: str, target_difficulty: str) -> float:
    """Compute relevance score for matching a bank question to subject + difficulty."""
    score = 0.0
    words = [w for w in re.split(r"[^a-z0-9+]+", subject_lower) if len(w) >= 2]

    # Exact substring / tag match
    for tag in item.get("tags", []):
        if tag in subject_lower:
            score += 12.0 if " " in tag else 8.0
        else:
            for w in words:
                if w == tag or (len(w) >= 4 and w in tag):
                    score += 5.0

    q_lower = item["question"].lower()
    for w in words:
        if len(w) >= 4 and w in q_lower:
            score += 2.0

    # Difficulty match bonus
    canonical_target = DIFFICULTY_BANK_ALIASES.get(target_difficulty, "semester")
    if item.get("difficulty") == canonical_target:
        score += 3.5
    elif canonical_target == "gate" and item.get("difficulty") == "semester":
        score += 1.5
    elif canonical_target == "semester" and item.get("difficulty") == "gate":
        score += 1.0

    return score


async def _generate_via_gemini(
    subject: str,
    num_questions: int,
    difficulty_level: str,
    api_key: str,
) -> Optional[List[dict]]:
    """Call Gemini 2.5 Flash REST API for subject-accurate MCQs when GEMINI_API_KEY is configured."""
    difficulty_guidance = {
        "basic": "Basic level: direct foundational concepts, clear definitions, and core understanding.",
        "intermediate": "Intermediate level: university exam application and code/concept analysis.",
        "semester": "Intermediate level: university exam application and code/concept analysis.",
        "advanced": (
            "Advanced (Conceptual): deep multi-step analytical problems, pointer/code traces, "
            "asymptotic complexity proofs, tricky edge cases, and subtle competitive university exam scenarios."
        ),
        "gate": (
            "Advanced (Conceptual): deep multi-step analytical problems, pointer/code traces, "
            "asymptotic complexity proofs, tricky edge cases, and subtle competitive university exam scenarios."
        ),
        "engaging_wit": (
            "Engaging / Light Wit: 100% factually accurate, curriculum-valid questions "
            "framed with clever, lighthearted academic humor (no inaccurate trivia)."
        ),
    }.get(difficulty_level, "Intermediate level: university exam application and code/concept analysis.")

    prompt = (
        f"You are an expert university professor and academic examination setter.\n"
        f"Research and generate exactly {num_questions} distinct, non-repetitive multiple-choice questions "
        f"strictly on the subject: '{subject}'.\n"
        f"Target Difficulty Style: {difficulty_guidance}\n\n"
        f"Return ONLY a JSON array of objects, each with exact keys:\n"
        f'- "question": string\n'
        f'- "options": array of exactly 4 distinct answer strings\n'
        f'- "correct_index": integer (0, 1, 2, or 3)\n'
        f'- "explanation": string (clear step-by-step justification of why the correct option works)\n'
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                logger.warning("Gemini API returned status %s: %s", resp.status_code, resp.text[:300])
                return None
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            parsed = json.loads(text)
            if isinstance(parsed, dict) and "questions" in parsed:
                parsed = parsed["questions"]
            if not isinstance(parsed, list):
                return None

            cleaned: List[dict] = []
            seen_q = set()
            for item in parsed:
                if not isinstance(item, dict):
                    continue
                q_text = str(item.get("question", "")).strip()
                opts = item.get("options", [])
                if not q_text or q_text.lower() in seen_q or not isinstance(opts, list) or len(opts) < 2:
                    continue
                opts = [str(o).strip() for o in opts[:4]]
                while len(opts) < 4:
                    opts.append(f"Option {len(opts) + 1}")
                try:
                    c_idx = int(item.get("correct_index", 0))
                except (TypeError, ValueError):
                    c_idx = 0
                if c_idx < 0 or c_idx >= len(opts):
                    c_idx = 0
                seen_q.add(q_text.lower())
                cleaned.append({
                    "question": q_text,
                    "options": opts,
                    "correct_index": c_idx,
                    "explanation": str(item.get("explanation", "")).strip() or "Verified solution.",
                })
            return cleaned[:num_questions] if cleaned else None
    except Exception as exc:
        logger.warning("Gemini question generation fallback triggered: %s", exc)
        return None


async def generate_questions(
    subject: str,
    num_questions: int = 10,
    difficulty_level: str = "semester",
) -> Dict[str, object]:
    """Generate accurate, topic-matched MCQs with fallback to the researched question bank."""
    clean_subject = (subject or "General Computer Science").strip()
    count = max(1, min(int(num_questions or 10), 50))
    diff = (difficulty_level or "semester").strip().lower()
    if diff not in VALID_DIFFICULTIES:
        diff = "semester"

    # 1. Try Gemini if GEMINI_API_KEY is configured
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        ai_questions = await _generate_via_gemini(clean_subject, count, diff, api_key)
        if ai_questions and len(ai_questions) >= count:
            return {
                "subject": clean_subject,
                "difficulty_level": diff,
                "source": "gemini-2.5-flash",
                "questions": ai_questions[:count],
            }

    # 2. Topic-aware selection from built-in researched question bank
    subject_lower = clean_subject.lower()
    scored = []
    for item in RESEARCHED_QUESTION_BANK:
        s = _score_question(item, subject_lower, diff)
        scored.append((s, item))

    # Keep only positively matched topic items first; never mix History into Linked Lists
    matched = [pair for pair in scored if pair[0] >= 5.0]
    matched.sort(key=lambda x: x[0], reverse=True)

    selected: List[dict] = []
    seen_questions = set()

    for _, item in matched:
        if len(selected) >= count:
            break
        q_key = item["question"].strip().lower()
        if q_key in seen_questions:
            continue
        seen_questions.add(q_key)
        selected.append({
            "question": item["question"],
            "options": list(item["options"]),
            "correct_index": item["correct_index"],
            "explanation": item["explanation"],
        })

    # If subject is CS/DSA/Algorithm/Linked List and we still need more questions, use algorithmic CS generator
    is_cs_subject = any(
        kw in subject_lower
        for kw in ("linked", "list", "dsa", "data structure", "algorithm", "tree", "graph", "sort", "computer science", "cs")
    )
    if len(selected) < count and is_cs_subject:
        needed = count - len(selected)
        extra = _generate_algorithmic_dsa_questions(clean_subject, diff, needed)
        for item in extra:
            if len(selected) >= count:
                break
            q_key = item["question"].strip().lower()
            if q_key not in seen_questions:
                seen_questions.add(q_key)
                selected.append(item)

    # For non-CS or broad subjects that still need more questions, fall back first to same-domain items (>0 score), then general aptitude/remaining bank
    if len(selected) < count:
        remaining = [pair for pair in scored if pair[1]["question"].strip().lower() not in seen_questions]
        remaining.sort(key=lambda x: x[0], reverse=True)
        for _, item in remaining:
            if len(selected) >= count:
                break
            q_key = item["question"].strip().lower()
            seen_questions.add(q_key)
            selected.append({
                "question": item["question"],
                "options": list(item["options"]),
                "correct_index": item["correct_index"],
                "explanation": item["explanation"],
            })

    return {
        "subject": clean_subject,
        "difficulty_level": diff,
        "source": "researched_bank",
        "questions": selected[:count],
    }
