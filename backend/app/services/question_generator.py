"""Strict Domain-Isolated Multi-Subject & Topic Question Generator Service."""

import json
import logging
import os
import re
from typing import Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

VALID_DIFFICULTIES = {"basic", "intermediate", "advanced", "engaging_wit", "semester", "gate"}

DIFFICULTY_BANK_ALIASES = {
    "basic": "basic",
    "intermediate": "intermediate",
    "semester": "intermediate",
    "advanced": "advanced",
    "gate": "advanced",
    "engaging_wit": "engaging_wit",
}


def _q(domain: str, subtopic: str, difficulty: str, question: str, options: List[str], correct_index: int, explanation: str) -> dict:
    return {
        "domain": domain,
        "subtopic": subtopic,
        "difficulty": difficulty,
        "question": question,
        "options": options,
        "correct_index": correct_index,
        "explanation": explanation,
    }


RESEARCHED_QUESTION_BANK: List[dict] = [
    # =========================================================================
    # CS / DSA: LINKED LISTS (16 questions)
    # =========================================================================
    _q("cs_dsa", "linked_list", "advanced",
       "Consider a singly linked list of n elements where only the head pointer (and no tail pointer) is maintained. What are the worst-case time complexities to insert at the front, insert at the end, and delete the last node respectively?",
       ["O(1), O(n), O(n)", "O(1), O(1), O(n)", "O(n), O(1), O(n)", "O(1), O(n), O(1)"], 0,
       "Inserting at head updates only head in O(1). Without a tail pointer, appending or deleting the tail (needing the penultimate node) requires traversing O(n) nodes."),
    _q("cs_dsa", "linked_list", "advanced",
       "In a circular singly linked list with n > 1 nodes, pointer P points to the LAST node (tail) instead of head. Which operation CANNOT be performed in O(1) time using P alone?",
       ["Inserting a new node at the front", "Inserting a new node at the rear", "Deleting the first node", "Deleting the last node pointed to by P"], 3,
       "P->next is the head, so front insert, rear insert, and deleting the first node take O(1). Deleting P itself requires finding P's predecessor in O(n) time."),
    _q("cs_dsa", "linked_list", "advanced",
       "In Floyd's cycle-detection algorithm on a singly linked list (prefix length m, cycle length L), slow moves 1 step and fast moves 2 steps. After first meeting at offset k inside the cycle, why do head and slow meet at the cycle entry when both advance 1 step?",
       ["m + k is a multiple of L", "fast always travels 2L steps before colliding", "m always equals L", "They always meet at L/2"], 0,
       "At meeting, slow moved d = m + c*L + k and fast moved 2d = m + c'*L + k, so d = (c'-c)*L, meaning m + k is an exact multiple of L."),
    _q("cs_dsa", "linked_list", "advanced",
       "An XOR linked list stores (prev_addr XOR next_addr) in each node's npx field. Given ONLY the pointer to an arbitrary middle node X (neither prev nor next), which operation is possible without starting from head or tail?",
       ["Moving to X's successor", "Moving to X's predecessor", "Inserting a node directly after X", "None of the above"], 3,
       "Decoding npx requires knowing one adjacent address (prev or next). With only X, neither neighbor's address can be recovered."),
    _q("cs_dsa", "linked_list", "advanced",
       "Two sorted singly linked lists of lengths m and n are merged in-place iteratively without allocating new nodes. What are the tight worst-case time and auxiliary space complexities?",
       ["Time: O(m + n), Auxiliary Space: O(1)", "Time: O(m * n), Auxiliary Space: O(1)", "Time: O(m + n), Auxiliary Space: O(m + n)", "Time: O((m + n) log(m + n)), Auxiliary Space: O(1)"], 0,
       "Iterative pointer relinking inspects each node once in O(m + n) time using only constant pointer variables (O(1) space)."),
    _q("cs_dsa", "linked_list", "advanced",
       "What does f(head) output on a singly linked list?\nvoid f(Node* p) { if (!p) return; f(p->next); printf(\"%d \", p->data); }",
       ["Elements from head to tail", "Elements in reverse order without modifying links", "Reverses the list in-place", "Only alternate elements"], 1,
       "Recursive descent reaches the tail before executing printf, printing values tail-to-head while leaving next pointers unchanged."),
    _q("cs_dsa", "linked_list", "advanced",
       "Given only a pointer P to a non-tail node in a singly linked list, how can node P be deleted in O(1) time?",
       ["Set P = P->next directly", "Copy P->next->data into P->data, link P->next = P->next->next, and free old P->next", "Hash every node's predecessor", "Impossible in O(1) time"], 1,
       "Because P is not the tail, overwriting P's data with its successor's data and unlinking the successor deletes the logical value in O(1) time."),
    _q("cs_dsa", "linked_list", "intermediate",
       "In a doubly linked list with head and tail pointers, deleting an arbitrary node pointed to by P (whether head, middle, or tail) runs in:",
       ["O(1) time", "O(log n) time", "O(n) time at the tail", "O(n) time in all cases"], 0,
       "Every node stores both prev and next pointers, allowing direct O(1) relinking of neighbors."),
    _q("cs_dsa", "linked_list", "intermediate",
       "Which single-pass algorithm finds the middle node of a singly linked list without counting total length first?",
       ["Two pointers where fast advances 2 steps per 1 step of slow", "Binary search on node pointers", "Converting the list into an array first", "Sorting the list in-place"], 0,
       "When fast (2x speed) reaches NULL, slow (1x speed) is positioned at the middle node in O(n) time and O(1) space."),
    _q("cs_dsa", "linked_list", "intermediate",
       "How many pointer updates are required to insert a new node between two existing adjacent nodes A and B in a doubly linked list?",
       ["2", "3", "4", "6"], 2,
       "Four links change: new->prev = A, new->next = B, A->next = new, and B->prev = new."),
    _q("cs_dsa", "linked_list", "basic",
       "What does the next pointer of the last node contain in a standard non-circular singly linked list?",
       ["Address of the head node", "NULL (or None)", "Address of itself", "Random garbage"], 1,
       "A linear singly linked list terminates with NULL in its tail node's next field."),
    _q("cs_dsa", "linked_list", "basic",
       "Which advantage does a singly linked list provide over a fixed-size static array?",
       ["O(1) random index lookup", "Dynamic growth and O(1) insertion after a known node without shifting elements", "Zero pointer memory overhead", "Better hardware spatial cache locality"], 1,
       "Linked lists grow dynamically on the heap and insert/delete by relinking pointers without shifting subsequent elements."),
    _q("cs_dsa", "linked_list", "basic",
       "What is the worst-case time complexity to search for a value k in an unsorted singly linked list of n nodes?",
       ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 2,
       "Without random access or sorting, linear traversal from head checks up to n nodes in O(n) time."),
    _q("cs_dsa", "linked_list", "intermediate",
       "Which data structure is most commonly paired with a doubly linked list to implement an O(1) get/put LRU Cache?",
       ["Binary Search Tree", "Hash Map (mapping keys to list node pointers)", "Min-Heap", "Trie"], 1,
       "A hash map locates any cached node in O(1) while the doubly linked list moves/evicts nodes in O(1)."),
    _q("cs_dsa", "linked_list", "advanced",
       "Reversing a singly linked list iteratively in-place requires how many auxiliary pointer variables (prev, curr, next) and what time complexity?",
       ["O(1) space and O(n) time", "O(n) space and O(n) time", "O(1) space and O(log n) time", "O(n) space and O(n^2) time"], 0,
       "Maintaining three pointers (prev, curr, next) flips all links in a single O(n) pass with O(1) extra space."),
    _q("cs_dsa", "linked_list", "engaging_wit",
       "Why does deleting a node in a singly linked list feel like forgetting where you parked when you only remember the car ahead of yours?",
       ["Each node only points forward ('next'), so without traversing from head you cannot tell the previous node to skip you", "Nodes are locked in contiguous RAM", "Pointers self-destruct after one dereference", "Singly linked lists forbid more than two nodes"], 0,
       "Singly linked lists lack backward 'prev' links, so unlinking a node cleanly requires finding its predecessor from the front."),

    # =========================================================================
    # CS / DSA: ARRAYS, STACKS & QUEUES (15 questions)
    # =========================================================================
    _q("cs_dsa", "arrays_stacks_queues", "advanced",
       "A circular queue is implemented using an array of size N with front and rear indices, sacrificing one slot to distinguish full from empty. What condition indicates the queue is FULL?",
       ["(rear + 1) % N == front", "rear == front", "(front + 1) % N == rear", "rear == N - 1"], 0,
       "Leaving one sentinel empty slot makes the full condition (rear + 1) % N == front while empty remains front == rear."),
    _q("cs_dsa", "arrays_stacks_queues", "advanced",
       "Using the aggregate/potential method, what is the amortized time complexity of n append operations on a dynamic array that doubles capacity whenever full?",
       ["O(1) per append", "O(log n) per append", "O(n) per append", "O(n log n) total"], 0,
       "Copy costs form a geometric series 1 + 2 + 4 + ... + n < 2n, yielding O(n) total time and O(1) amortized per append."),
    _q("cs_dsa", "arrays_stacks_queues", "intermediate",
       "What is the postfix form of the infix expression A + B * (C - D) / E?",
       ["A B C D - * E / +", "A B + C D - * E /", "A B C * D - E / +", "A B C D - E / * +"], 0,
       "Parentheses (C - D) evaluate first (C D -), then * with B, then / E, and finally + with A."),
    _q("cs_dsa", "arrays_stacks_queues", "intermediate",
       "What is the minimum number of standard FIFO queues needed to implement a LIFO stack without other dynamic collections?",
       ["1 (by rotating elements on push or pop)", "2 (when preserving O(1) without rotation)", "3", "4"], 0,
       "A single queue can simulate a stack by rotating the previous n-1 elements after each enqueue (or 2 queues can swap roles)."),
    _q("cs_dsa", "arrays_stacks_queues", "advanced",
       "A queue is implemented using two stacks S1 (for enqueue) and S2 (for dequeue). Across m enqueues and dequeues, what is the amortized complexity per operation?",
       ["O(1)", "O(log m)", "O(m)", "O(m^2)"], 0,
       "Each element is pushed to S1 once, moved from S1 to S2 at most once, and popped from S2 once—at most 3 stack ops per item, or O(1) amortized."),
    _q("cs_dsa", "arrays_stacks_queues", "basic",
       "Which principle governs a Queue data structure?",
       ["LIFO (Last-In, First-Out)", "FIFO (First-In, First-Out)", "Random Priority Access", "Hierarchical Ordering"], 1,
       "Queues enqueue at the rear and dequeue from the front (First-In, First-Out)."),
    _q("cs_dsa", "arrays_stacks_queues", "intermediate",
       "Which stack-based technique solves the 'Next Greater Element' problem for every element of an array of size n in O(n) time?",
       ["Monotonic decreasing stack", "Recursive MergeSort", "Hash table chaining", "Binary heapify"], 0,
       "Each index is pushed and popped from a monotonic stack at most once, solving all n queries in O(n) total time."),
    _q("cs_dsa", "arrays_stacks_queues", "basic",
       "In row-major order for a 2D array A[M][N] (0-indexed) stored at base B with element size w, what is the address of A[i][j]?",
       ["B + w * (i * N + j)", "B + w * (j * M + i)", "B + w * (i + j)", "B + w * (i * M + j)"], 0,
       "Row-major storage skips i complete rows of N elements each, then advances j elements."),
    _q("cs_dsa", "arrays_stacks_queues", "intermediate",
       "Which data structure allows O(1) insertion and deletion at BOTH front and rear ends?",
       ["Singly Linked Stack", "Double-Ended Queue (Deque)", "Priority Heap", "Linear Array"], 1,
       "A Deque (double-ended queue) supports push/pop operations at both ends in O(1) time."),
    _q("cs_dsa", "arrays_stacks_queues", "advanced",
       "If the sequence [1, 2, 3, 4] is pushed onto a stack in order (interleaved with arbitrary pops), which output permutation is IMPOSSIBLE?",
       ["[2, 4, 3, 1]", "[3, 2, 4, 1]", "[4, 2, 3, 1]", "[1, 3, 2, 4]"], 2,
       "In [4, 2, 3, 1], 4 pops first so 1, 2, 3 are all already on the stack with 3 above 2; therefore 2 cannot pop before 3."),
    _q("cs_dsa", "arrays_stacks_queues", "basic",
       "Evaluating the postfix expression `6 2 3 + - 3 8 2 / + *` yields:",
       ["7", "14", "-7", "21"], 0,
       "2+3=5; 6-5=1; 8/2=4; 3+4=7; 1*7=7."),
    _q("cs_dsa", "arrays_stacks_queues", "intermediate",
       "Which data structure checks balanced parentheses `({[]})` in O(n) time?",
       ["Stack", "Circular Queue", "Trie", "Adjacency List"], 0,
       "Opening brackets push onto a stack and closing brackets verify and pop the most recent unmatched opener."),
    _q("cs_dsa", "arrays_stacks_queues", "advanced",
       "In a sliding window maximum over an array of length n with window size k, using a monotonic deque yields time complexity:",
       ["O(n)", "O(n log k)", "O(n * k)", "O(k^2)"], 0,
       "Each index enters and leaves the deque at most once, keeping overall time linear O(n)."),
    _q("cs_dsa", "arrays_stacks_queues", "basic",
       "What happens when you attempt to pop from an empty stack?",
       ["Stack Overflow", "Stack Underflow", "Automatic array doubling", "Silent zero return in all languages"], 1,
       "Attempting to remove an item from an empty stack triggers a Stack Underflow error."),
    _q("cs_dsa", "arrays_stacks_queues", "engaging_wit",
       "Why is a stack often compared to a spring-loaded cafeteria plate dispenser?",
       ["You only ever take the top plate that was placed there last (LIFO)—digging straight to the bottom breaks the rules", "Plates automatically sort themselves by weight", "Every plate is linked in a circle", "Two plates pop out at once"], 0,
       "Like a cafeteria plate stack, a LIFO stack only exposes its most recently pushed top element."),

    # =========================================================================
    # CS / DSA: TREES & GRAPHS (15 questions)
    # =========================================================================
    _q("cs_dsa", "trees_graphs", "advanced",
       "What is the minimum number of nodes in an AVL tree of height h = 5 (where a single-node tree has height 0)?",
       ["12", "20", "21", "33"], 1,
       "N(h) = 1 + N(h-1) + N(h-2) with N(0)=1, N(1)=2 -> N(2)=4, N(3)=7, N(4)=12, N(5)=20."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "Building a binary max-heap from an unsorted array of n elements using Floyd's bottom-up heapify takes worst-case time:",
       ["Theta(n log n)", "Theta(n)", "Theta(log n)", "Theta(n^2)"], 1,
       "Summing work over tree heights converges to <= 2n swaps, giving linear Theta(n) complexity."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "Why can Dijkstra's shortest-path algorithm fail on a directed graph with negative edge weights (even without negative cycles)?",
       ["Adjacency matrices disallow negative numbers", "Once a vertex is finalized from the priority queue, Dijkstra assumes no later path through unvisited vertices can shorten it", "Min-heaps cannot store negative keys", "BFS loops infinitely"], 1,
       "Dijkstra relies on monotonic non-decreasing path costs; a negative edge encountered later can yield a shorter path to an already finalized node."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "The preorder traversal of a Binary Search Tree is [15, 10, 8, 12, 20, 17, 25]. What is its postorder traversal?",
       ["[8, 12, 10, 17, 25, 20, 15]", "[8, 10, 12, 15, 17, 20, 25]", "[25, 17, 20, 12, 8, 10, 15]", "[8, 12, 17, 25, 10, 20, 15]"], 0,
       "Root is 15; left subtree [10,8,12] gives postorder [8,12,10]; right subtree [20,17,25] gives [17,25,20]; root 15 is last."),
    _q("cs_dsa", "trees_graphs", "intermediate",
       "Which traversal of a Binary Search Tree ALWAYS outputs keys in non-decreasing sorted order?",
       ["Preorder", "Inorder", "Postorder", "Level-order"], 1,
       "Inorder (Left -> Root -> Right) visits all smaller left-subtree keys before Root and larger right-subtree keys after."),
    _q("cs_dsa", "trees_graphs", "intermediate",
       "In an undirected connected graph with V vertices and E edges, any spanning tree contains exactly how many edges?",
       ["V", "V - 1", "E - V", "V + 1"], 1,
       "A tree spanning V vertices is minimally connected and acyclic with exactly V - 1 edges."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "Which algorithm finds a Minimum Spanning Tree by repeatedly adding the smallest-weight edge that does not form a cycle (using Disjoint Set Union)?",
       ["Kruskal's Algorithm", "Bellman-Ford Algorithm", "Floyd-Warshall Algorithm", "Topological Sort"], 0,
       "Kruskal sorts all edges by weight and merges components via Union-Find when endpoints lie in different sets."),
    _q("cs_dsa", "trees_graphs", "intermediate",
       "Which graph traversal uses a Queue and guarantees finding the shortest path (minimum edge count) in an unweighted graph?",
       ["Depth-First Search (DFS)", "Breadth-First Search (BFS)", "Prim's Algorithm", "Tarjan's Algorithm"], 1,
       "BFS explores vertices layer by layer in increasing edge distance from the source."),
    _q("cs_dsa", "trees_graphs", "basic",
       "What is the maximum number of children any node can have in a binary tree?",
       ["1", "2", "3", "Unlimited"], 1,
       "Every node in a binary tree has at most two children (left and right)."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "A topological ordering exists for a directed graph G if and only if:",
       ["G is a Directed Acyclic Graph (DAG)", "G is strongly connected", "G has an Euler circuit", "G is complete"], 0,
       "Any directed cycle creates circular dependencies that make linear topological ordering impossible."),
    _q("cs_dsa", "trees_graphs", "intermediate",
       "Deleting the maximum element (root) from a binary max-heap of n elements takes worst-case time:",
       ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 1,
       "Replacing the root with the last leaf and sifting down traverses at most the tree height O(log n)."),
    _q("cs_dsa", "trees_graphs", "basic",
       "In a non-empty binary tree with n0 leaf nodes and n2 nodes of degree 2, what is the relation between n0 and n2?",
       ["n0 = n2 + 1", "n0 = 2 * n2", "n0 = n2 - 1", "n0 = n2"], 0,
       "Counting edges gives n0 + n1 + n2 - 1 = n1 + 2*n2, simplifying directly to n0 = n2 + 1."),
    _q("cs_dsa", "trees_graphs", "advanced",
       "Which shortest-path algorithm computes all-pairs shortest paths in O(V^3) time and handles negative edge weights (without negative cycles)?",
       ["Floyd-Warshall Algorithm", "Dijkstra's Algorithm", "BFS", "Kruskal's Algorithm"], 0,
       "Floyd-Warshall uses dynamic programming over intermediate vertices k = 1..V in O(V^3) time."),
    _q("cs_dsa", "trees_graphs", "intermediate",
       "In an AVL tree, if a Left-Right (LR) balance violation occurs after insertion, which rotation sequence restores balance?",
       ["Single right rotation", "Left rotation on left child, followed by right rotation on unbalanced ancestor", "Single left rotation", "Right rotation on right child, then left rotation"], 1,
       "An LR imbalance requires a double rotation: first rotate the left child left, then rotate the ancestor right."),
    _q("cs_dsa", "trees_graphs", "engaging_wit",
       "Why does Breadth-First Search (BFS) never skip ahead like an impatient tourist?",
       ["Its FIFO queue forces it to visit every vertex at distance d before peeking at any vertex at distance d + 1", "It deletes edges after crossing them once", "It randomly picks vertices", "It only works on trees with 2 leaves"], 0,
       "BFS expands nodes strictly in FIFO wave-fronts by hop distance from the start node."),

    # =========================================================================
    # CS / DSA: SORTING, SEARCHING & ALGORITHMS (15 questions)
    # =========================================================================
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "Using the Master Theorem, what is the asymptotic solution to T(n) = 2T(n/2) + n log n?",
       ["Theta(n log n)", "Theta(n (log n)^2)", "Theta(n^2)", "Theta(n log log n)"], 1,
       "With a=2, b=2, n^(log_b a) = n. Extended Case 2 (k=1) yields Theta(n log^(k+1) n) = Theta(n (log n)^2)."),
    _q("cs_dsa", "sorting_algorithms", "intermediate",
       "Which comparison-based sorting algorithm guarantees O(n log n) worst-case time AND preserves relative order of equal keys (stability)?",
       ["QuickSort", "HeapSort", "MergeSort", "Selection Sort"], 2,
       "MergeSort is stable and runs in O(n log n) worst-case time, unlike QuickSort (O(n^2) worst) or HeapSort (unstable)."),
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "What is the theoretical lower bound on the number of comparisons needed by ANY comparison-based sorting algorithm in the worst case for n elements?",
       ["Omega(n)", "Omega(n log n)", "Omega(n^2)", "Omega(log n)"], 1,
       "A binary decision tree must have >= n! leaves, requiring height >= log2(n!) = Omega(n log n)."),
    _q("cs_dsa", "sorting_algorithms", "intermediate",
       "When an input array of size n is already sorted in ascending order, what is the time complexity of Insertion Sort?",
       ["O(n)", "O(n log n)", "O(n^2)", "O(log n)"], 0,
       "Each element is compared once against its immediate predecessor and makes zero shifts, giving O(n) best-case time."),
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "In Lomuto or Hoare QuickSort without randomization, picking the first or last element as pivot on an already-sorted array produces:",
       ["O(n) time", "O(n log n) time", "O(n^2) worst-case time", "O(log n) time"], 2,
       "Every partition splits into sizes 0 and n - 1, giving T(n) = T(n-1) + Theta(n) = Theta(n^2)."),
    _q("cs_dsa", "sorting_algorithms", "basic",
       "What prerequisite must an array satisfy before Binary Search can be applied directly?",
       ["All elements must be positive", "The array must be sorted in monotonic order", "Length must be a power of 2", "No duplicate values may exist"], 1,
       "Binary Search compares the midpoint against the target to discard half the search space, requiring sorted order."),
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "Which linear-time non-comparison algorithm sorts n integers in range [0, k] in O(n + k) time and O(n + k) space while remaining stable?",
       ["Counting Sort", "Shell Sort", "QuickSort", "HeapSort"], 0,
       "Counting Sort counts key frequencies and computes prefix sums to place elements stably in O(n + k) time."),
    _q("cs_dsa", "sorting_algorithms", "intermediate",
       "Which algorithmic paradigm solves optimization problems exhibiting BOTH optimal substructure and overlapping subproblems without recomputing states?",
       ["Dynamic Programming", "Divide and Conquer", "Backtracking", "Brute Force"], 0,
       "Dynamic Programming caches (memoizes or tabulates) overlapping subproblem results to avoid exponential re-evaluation."),
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "For the 0/1 Knapsack problem with n items and integer capacity W, the standard bottom-up dynamic programming table runs in:",
       ["O(n log W)", "O(n * W) pseudo-polynomial time", "O(n + W)", "O(2^n)"], 1,
       "Filling an (n+1) x (W+1) DP table takes O(nW) time, which is pseudo-polynomial in the numeric value of W."),
    _q("cs_dsa", "sorting_algorithms", "intermediate",
       "Why does the Greedy strategy work for Fractional Knapsack in O(n log n) time, whereas it fails for 0/1 Knapsack?",
       ["Items in Fractional Knapsack can be split proportionally by value/weight ratio", "0/1 Knapsack does not allow sorting", "Fractional Knapsack has O(1) items", "Greedy always maximizes items count only"], 0,
       "Divisibility guarantees taking highest value-per-unit-weight greedily fills capacity optimally; indivisible 0/1 items can leave gaps."),
    _q("cs_dsa", "sorting_algorithms", "basic",
       "Which sorting algorithm repeatedly selects the minimum element from the unsorted suffix and swaps it to the front, using at most n - 1 swaps?",
       ["Selection Sort", "Bubble Sort", "MergeSort", "Radix Sort"], 0,
       "Selection Sort performs O(n^2) comparisons but only O(n) swaps."),
    _q("cs_dsa", "sorting_algorithms", "advanced",
       "What is the tight worst-case time complexity of Strassen's matrix multiplication algorithm for two n x n matrices?",
       ["O(n^3)", "O(n^log2(7)) ≈ O(n^2.807)", "O(n^2 log n)", "O(n^2)"], 1,
       "Strassen reduces recursive submatrix multiplications from 8 to 7: T(n) = 7T(n/2) + O(n^2) = O(n^log2(7))."),
    _q("cs_dsa", "sorting_algorithms", "intermediate",
       "Which recurrence relation characterizes standard Binary Search on n sorted elements?",
       ["T(n) = T(n/2) + O(1)", "T(n) = 2T(n/2) + O(1)", "T(n) = T(n-1) + O(1)", "T(n) = 2T(n/2) + O(n)"], 0,
       "Binary Search recurses into a single half of the array after O(1) midpoint comparison, giving O(log n)."),
    _q("cs_dsa", "sorting_algorithms", "basic",
       "Which asymptotic notation expresses a tight bound (both upper and lower bound) on an algorithm's growth rate?",
       ["Big-O (O)", "Big-Omega (Ω)", "Big-Theta (Θ)", "Little-o (o)"], 2,
       "Big-Theta bounds a function from both above and below within constant factors."),
    _q("cs_dsa", "sorting_algorithms", "engaging_wit",
       "Why did Bubble Sort get invited to the algorithm party only as a teaching example?",
       ["Because moving elements one tiny neighbor-swap at a time in O(n^2) is great for demos and terrible for production datasets", "Because it runs in O(1) time on random data", "Because it refuses to sort integers", "Because it uses O(n^3) extra memory"], 0,
       "Bubble Sort's O(n^2) swaps make it easy to visualize conceptually but slow for large inputs compared to O(n log n) sorts."),

    # =========================================================================
    # CS / PROGRAMMING: C / C++ / PYTHON (15 questions)
    # =========================================================================
    _q("cs_programming", "c_cpp_python", "advanced",
       "In C, if `int a[5] = {10, 20, 30, 40, 50}; int *p = a;`, what does `*(p + 3)` evaluate to?",
       ["13", "30", "40", "Compile-time error"], 2,
       "Pointer arithmetic scales by sizeof(int), so p + 3 points to a[3], whose value is 40."),
    _q("cs_programming", "c_cpp_python", "advanced",
       "What happens when a C function returns a pointer to a non-static local array declared inside that function?",
       ["Valid heap memory is returned", "A dangling pointer is returned because the local stack frame is reclaimed on function return", "The compiler promotes it to global static automatically", "Only the first element is freed"], 1,
       "Automatic local variables live on the call stack and expire when the function returns; dereferencing the pointer causes undefined behavior."),
    _q("cs_programming", "c_cpp_python", "intermediate",
       "In Python, what is printed by calling `f(1)` then `f(2)` on `def f(x, acc=[]): acc.append(x); return acc`?",
       ["[1] then [2]", "[1] then [1, 2]", "TypeError", "[] then [2]"], 1,
       "Default mutable arguments in Python are evaluated once at function definition time, so subsequent calls mutate the same list."),
    _q("cs_programming", "c_cpp_python", "intermediate",
       "Which C standard library function allocates zero-initialized contiguous memory for an array of nmemb elements of size bytes each?",
       ["malloc()", "calloc()", "realloc()", "alloca()"], 1,
       "calloc(nmemb, size) allocates nmemb * size bytes and initializes all bits to zero."),
    _q("cs_programming", "c_cpp_python", "basic",
       "What is the average-case time complexity of key lookup `key in my_dict` in Python's dictionary (hash table)?",
       ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 0,
       "Python dicts use open-addressing hash tables, providing O(1) average lookup time."),
    _q("cs_programming", "c_cpp_python", "advanced",
       "In C++, why should a polymorphic base class with virtual methods define a `virtual` destructor?",
       ["To allow multiple inheritance", "So deleting a derived object through a base pointer invokes the derived destructor first and avoids resource leaks", "To prevent copy construction", "To allocate objects on the stack"], 1,
       "Without a virtual destructor, `delete basePtr;` exhibits undefined behavior and skips the derived class's destructor."),
    _q("cs_programming", "c_cpp_python", "intermediate",
       "In Python, what distinguishes a generator function using `yield` from a regular function returning a list?",
       ["Generators compute values lazily one at a time in O(1) memory rather than materializing the full sequence", "Generators execute in separate OS processes", "Generators cannot be iterated with for-loops", "Generators only yield strings"], 0,
       "A generator suspends execution between yields, producing items on demand without allocating the entire list in RAM."),
    _q("cs_programming", "c_cpp_python", "basic",
       "Which operator in C obtains the memory address of a variable `x`?",
       ["*", "&", "->", "::"], 1,
       "The unary address-of operator `&x` yields a pointer to `x`."),
    _q("cs_programming", "c_cpp_python", "advanced",
       "What is the time complexity of `my_list.insert(0, item)` on a Python `list` of length n?",
       ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 2,
       "Python lists are contiguous dynamic arrays; inserting at index 0 shifts all n existing object references right."),
    _q("cs_programming", "c_cpp_python", "intermediate",
       "What is a memory leak in C/C++?",
       ["Accessing out-of-bounds stack variables", "Dynamically allocated heap memory that is never freed and has lost all reachable pointers", "Dividing by zero", "Stack overflow from infinite recursion"], 1,
       "Heap blocks allocated with malloc/new remain reserved until explicitly freed; losing references leaks them for the process lifetime."),
    _q("cs_programming", "c_cpp_python", "basic",
       "Which Python keyword creates an anonymous single-expression inline function?",
       ["def", "lambda", "yield", "async"], 1,
       "`lambda args: expr` defines an anonymous inline function."),
    _q("cs_programming", "c_cpp_python", "advanced",
       "In C, what does `const int *ptr` declare vs `int * const ptr`?",
       ["Pointer to constant int vs constant pointer to mutable int", "Both forbid modifying ptr", "Both forbid modifying *ptr", "Syntax error in C99"], 0,
       "`const int *ptr` prevents modifying `*ptr`; `int * const ptr` prevents reassigning `ptr` itself."),
    _q("cs_programming", "c_cpp_python", "intermediate",
       "How does tail recursion differ from general non-tail recursion?",
       ["The recursive call is the final operation in the function, allowing compilers to reuse the current stack frame", "Tail recursion runs without a base case", "Tail recursion always uses a heap queue", "Tail recursion is slower by O(n^2)"], 0,
       "Because no work remains after the recursive call returns, tail-call optimization can turn recursion into a loop in O(1) stack space."),
    _q("cs_programming", "c_cpp_python", "basic",
       "Which built-in Python data type is immutable and therefore hashable (when containing hashable elements)?",
       ["list", "set", "tuple", "dict"], 2,
       "Tuples are immutable sequences and can serve as dictionary keys or set members if their elements are also hashable."),
    _q("cs_programming", "c_cpp_python", "engaging_wit",
       "Why do C programmers say 'free() early, free() once, and never call a pointer after the breakup'?",
       ["Forgetting to free leaks memory, freeing twice corrupts the allocator, and using a pointer after free() is a classic dangling-pointer bug", "Because free() deletes variables at compile time", "Because C forbids pointers inside functions", "Because heap memory automatically expires after 5 seconds"], 0,
       "Proper heap lifecycle hygiene avoids memory leaks, double-free vulnerabilities, and use-after-free undefined behavior."),

    # =========================================================================
    # CS: OPERATING SYSTEMS (16 questions)
    # =========================================================================
    _q("cs_os", "operating_systems", "advanced",
       "A C program executes three consecutive `fork()` calls (`fork(); fork(); fork();`), all succeeding. How many NEW child processes are created?",
       ["3", "6", "7", "8"], 2,
       "n consecutive fork() calls yield 2^n total processes (8), so 8 - 1 = 7 new child processes are created."),
    _q("cs_os", "operating_systems", "advanced",
       "A system has TLB hit ratio 90%, TLB lookup 10 ns, and main memory access 100 ns (single-level page table). What is the Effective Memory Access Time (EMAT)?",
       ["110 ns", "120 ns", "190 ns", "200 ns"], 1,
       "EMAT = 0.9*(10+100) + 0.1*(10+100+100) = 99 + 21 = 120 ns."),
    _q("cs_os", "operating_systems", "advanced",
       "Which page replacement algorithm can exhibit Belady's anomaly (more page faults when given more physical frames)?",
       ["LRU", "Optimal (MIN)", "FIFO", "LFU Stack Variant"], 2,
       "FIFO lacks the stack inclusion property, whereas LRU and Optimal are stack algorithms immune to Belady's anomaly."),
    _q("cs_os", "operating_systems", "intermediate",
       "Which of Coffman's four conditions is NOT required for deadlock?",
       ["Mutual Exclusion", "Hold and Wait", "Preemptive Resource Allocation", "Circular Wait"], 2,
       "Deadlock requires No Preemption alongside Mutual Exclusion, Hold and Wait, and Circular Wait."),
    _q("cs_os", "operating_systems", "basic",
       "Which CPU scheduling policy assigns every ready process a fixed time quantum in cyclic order?",
       ["FCFS", "Round Robin (RR)", "Shortest Job First (SJF)", "Non-preemptive Priority"], 1,
       "Round Robin cycles through the ready queue giving each process at most one quantum per turn."),
    _q("cs_os", "operating_systems", "advanced",
       "Three processes P1, P2, P3 arrive at t=0 with burst times 10, 4, 2 ms respectively under non-preemptive SJF. What is the average waiting time?",
       ["2.67 ms", "4.0 ms", "6.0 ms", "5.33 ms"], 0,
       "Order is P3 (0..2), P2 (2..6), P1 (6..16). Wait times: P3=0, P2=2, P1=6 -> avg = (0+2+6)/3 = 2.67 ms."),
    _q("cs_os", "operating_systems", "advanced",
       "A 32-bit virtual address space uses 4 KB pages and 4-byte page table entries. How many entries exist in a single-level page table per process?",
       ["2^10 (1,024)", "2^20 (1,048,576)", "2^12 (4,096)", "2^22"], 1,
       "4 KB = 2^12 bytes, leaving 32 - 12 = 20 virtual page number bits -> 2^20 entries."),
    _q("cs_os", "operating_systems", "intermediate",
       "What does Banker's Algorithm verify before granting a process's resource request?",
       ["That the resulting system state remains a safe state with at least one deadlock-free completion sequence", "That CPU temperature is below threshold", "That all threads share the same stack", "That no interrupts occur during I/O"], 0,
       "Banker's Algorithm simulates allocation and checks if a safe execution sequence exists for all processes."),
    _q("cs_os", "operating_systems", "intermediate",
       "Why is context switching between threads of the SAME process generally faster than switching between different processes?",
       ["Threads share the same virtual address space (no TLB flush / CR3 page-table switch needed)", "Threads cannot enter kernel mode", "Threads have no CPU registers", "Processes never use RAM"], 0,
       "Same-process threads share code, heap, and page tables, avoiding expensive address-space/TLB invalidations."),
    _q("cs_os", "operating_systems", "basic",
       "What distinguishes a binary semaphore/mutex from a counting semaphore?",
       ["A mutex/binary semaphore restricts values to 0 and 1 (mutual exclusion), while a counting semaphore tracks multiple identical resource units", "Counting semaphores cannot block threads", "Binary semaphores only work on single-core CPUs", "There is no difference"], 0,
       "Counting semaphores initialize to k >= 1 to manage pools of k identical resources; binary semaphores lock critical sections."),
    _q("cs_os", "operating_systems", "advanced",
       "Which problem can occur in Priority Scheduling when low-priority processes wait indefinitely behind continuous high-priority arrivals, and how is it fixed?",
       ["Starvation; fixed by Aging (gradually boosting priority of waiting processes)", "Thrashing; fixed by adding disk swap", "Deadlock; fixed by disabling interrupts", "Fragmentation; fixed by compaction"], 0,
       "Indefinite blocking (starvation) is prevented by aging, which increases priority over waiting time."),
    _q("cs_os", "operating_systems", "intermediate",
       "What is external fragmentation, and which memory management scheme eliminates it?",
       ["Unusable free holes between variable-sized partitions; eliminated by Paging", "Wasted space inside a fixed page; eliminated by Contiguous Allocation", "Swap disk failure; eliminated by FCFS", "TLB miss penalty; eliminated by Segmentation"], 0,
       "Paging divides physical memory into fixed-size frames, allowing non-contiguous frame allocation without external fragmentation."),
    _q("cs_os", "operating_systems", "basic",
       "Which OS mechanism translates virtual addresses generated by the CPU into physical RAM addresses?",
       ["Memory Management Unit (MMU)", "Direct Memory Access (DMA)", "Spooler", "Assembler"], 0,
       "The hardware MMU (assisted by the TLB and OS page tables) performs virtual-to-physical address translation."),
    _q("cs_os", "operating_systems", "advanced",
       "Under Round Robin scheduling with quantum q = 4 ms, P1 (burst 6) and P2 (burst 3) arrive at t = 0. What is the turnaround time of P1?",
       ["6 ms", "7 ms", "9 ms", "4 ms"], 2,
       "P1 runs 0..4 (rem 2), P2 runs 4..7 (finishes), P1 runs 7..9 (finishes). Turnaround of P1 = 9 - 0 = 9 ms."),
    _q("cs_os", "operating_systems", "intermediate",
       "What is a zombie process in Unix/Linux?",
       ["A process that has terminated execution but still has an entry in the process table awaiting wait() by its parent", "A process stuck in an infinite loop", "A process without a PID", "A kernel thread running during boot"], 0,
       "A terminated child keeps its exit status in the process table until the parent reaps it via wait()/waitpid()."),
    _q("cs_os", "operating_systems", "engaging_wit",
       "When an OS spends more time frantically swapping pages to disk than executing code—like a student endlessly reorganizing textbooks instead of studying—this is called:",
       ["Thrashing", "Spooling", "Deadlock", "Pipelining"], 0,
       "Thrashing happens when active working sets exceed RAM, causing relentless page faults and collapsing CPU throughput."),

    # =========================================================================
    # CS: DBMS & SQL (16 questions)
    # =========================================================================
    _q("cs_dbms", "dbms", "advanced",
       "Relation R(A, B, C) has functional dependencies AB -> C and C -> B. What is the highest normal form satisfied by R?",
       ["1NF only", "2NF only", "3NF (but NOT BCNF)", "BCNF"], 2,
       "Candidate keys are AB and AC, so every attribute is prime (3NF holds). However, C -> B has non-superkey LHS C, violating BCNF."),
    _q("cs_dbms", "dbms", "advanced",
       "A concurrent schedule S of transactions T1..Tn is conflict-serializable if and only if:",
       ["Every transaction uses shared locks only", "Its conflict precedence graph is acyclic", "All reads precede all writes", "Transactions never overlap"], 1,
       "Conflict serializability holds iff the directed precedence graph contains no cycles."),
    _q("cs_dbms", "dbms", "advanced",
       "Why are B+ trees preferred over standard B-trees for relational database table indexes?",
       ["Data pointers reside only in sequentially linked leaves, maximizing internal node fanout and speeding range queries", "B+ trees allow unbalanced leaves", "B+ trees guarantee O(1) lookup without disk access", "B+ trees forbid duplicate keys"], 0,
       "Higher internal branching reduces tree depth/disk reads while linked leaf pages scan ranges sequentially."),
    _q("cs_dbms", "dbms", "intermediate",
       "In ACID transactions, which property guarantees committed updates survive crashes or power loss?",
       ["Atomicity", "Consistency", "Isolation", "Durability"], 3,
       "Durability (enforced via write-ahead redo logs) ensures committed changes persist across failures."),
    _q("cs_dbms", "dbms", "basic",
       "Which SQL clause filters grouped aggregate results AFTER GROUP BY is applied?",
       ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], 1,
       "WHERE filters rows before grouping; HAVING filters aggregated groups."),
    _q("cs_dbms", "dbms", "advanced",
       "In SQL, what is the difference between putting a filter condition on the right table inside `ON` vs inside `WHERE` of a `LEFT OUTER JOIN`?",
       ["In `ON`, unmatched left rows are still preserved with NULLs; in `WHERE`, NULL-padded rows are filtered out, turning it into an inner join", "Both behave identically in SQL-92", "`WHERE` executes before `FROM`", "`ON` cannot compare columns to literals"], 0,
       "Filtering a right-table column to a constant in WHERE discards NULL-extended left rows."),
    _q("cs_dbms", "dbms", "intermediate",
       "Which concurrency anomaly occurs when Transaction T1 reads uncommitted data written by Transaction T2, and T2 later aborts?",
       ["Dirty Read (WR conflict)", "Phantom Read", "Lost Update", "Deadlock"], 0,
       "Reading uncommitted values that may roll back is a Dirty Read, prevented by Read Committed isolation and Strict 2PL."),
    _q("cs_dbms", "dbms", "advanced",
       "Strict Two-Phase Locking (Strict 2PL) prevents cascading rollbacks by requiring transactions to:",
       ["Hold all exclusive (write) locks until commit or abort", "Release all locks immediately after reading", "Acquire locks in alphabetical order", "Disable indexes during writes"], 0,
       "Holding exclusive locks until commit ensures no other transaction can read uncommitted writes."),
    _q("cs_dbms", "dbms", "intermediate",
       "What does Second Normal Form (2NF) eliminate in a 1NF relation?",
       ["Partial dependencies of non-prime attributes on a proper subset of any candidate key", "Transitive dependencies", "Multi-valued dependencies", "Repeating groups"], 0,
       "2NF ensures no non-prime attribute depends on only part of a composite candidate key."),
    _q("cs_dbms", "dbms", "basic",
       "Which SQL constraint uniquely identifies each row in a table and disallows NULL values?",
       ["FOREIGN KEY", "PRIMARY KEY", "CHECK", "DEFAULT"], 1,
       "A PRIMARY KEY enforces both uniqueness and NOT NULL."),
    _q("cs_dbms", "dbms", "advanced",
       "Given R(A, B, C, D) and FDs A -> B, B -> C, C -> D, what is the single candidate key of R?",
       ["A", "AB", "D", "ABCD"], 0,
       "Closure A+ = {A, B, C, D} covers all attributes, and no proper subset is smaller than 1 attribute."),
    _q("cs_dbms", "dbms", "intermediate",
       "Which relational algebra operator returns tuples from relation R that match ALL tuples in relation S (used for 'enrolled in all courses' queries)?",
       ["Division (÷)", "Cartesian Product (×)", "Union (∪)", "Set Difference (−)"], 0,
       "Relational division captures universal quantification ('for all') queries."),
    _q("cs_dbms", "dbms", "basic",
       "Which SQL statement removes all rows from a table quickly without logging individual row deletions (and cannot always be rolled back depending on DBMS)?",
       ["TRUNCATE TABLE", "DELETE ROW", "DROP COLUMN", "ALTER TABLE"], 0,
       "TRUNCATE deallocates table data pages rapidly while preserving the table schema."),
    _q("cs_dbms", "dbms", "intermediate",
       "What does Write-Ahead Logging (WAL) require before a modified data page is flushed to disk?",
       ["The corresponding log record must first be flushed to stable storage", "All users must log out", "A checkpoint must delete old backups", "The index must be dropped"], 0,
       "Writing the undo/redo log record to disk first guarantees crash recovery can undo or redo changes safely."),
    _q("cs_dbms", "dbms", "basic",
       "Which aggregate function returns the total number of rows matching a query?",
       ["SUM()", "COUNT()", "AVG()", "TOTAL()"], 1,
       "COUNT(*) or COUNT(column) counts matching records."),
    _q("cs_dbms", "dbms", "engaging_wit",
       "Why is running `DELETE FROM students;` without a `WHERE` clause the database equivalent of forgetting to save before closing?",
       ["Because without a WHERE predicate, SQL politely deletes every single row in the table", "Because DELETE drops the entire database server", "Because WHERE only works with SELECT", "Because SQL automatically backs up rows to email"], 0,
       "An unqualified DELETE removes every tuple in the relation—always double-check the WHERE clause (or wrap in a transaction)."),

    # =========================================================================
    # CS: COMPUTER NETWORKS (15 questions)
    # =========================================================================
    _q("cs_networks", "computer_networks", "advanced",
       "In TCP Reno congestion control, if cwnd = 32 MSS and 3 duplicate ACKs arrive, what are ssthresh and cwnd immediately upon entering fast recovery (excluding inflation)?",
       ["ssthresh = 16 MSS, cwnd = 1 MSS", "ssthresh = 16 MSS, cwnd = 16 MSS", "ssthresh = 32 MSS, cwnd = 16 MSS", "ssthresh = 1 MSS, cwnd = 1 MSS"], 1,
       "3 duplicate ACKs halve ssthresh = cwnd/2 = 16 MSS and set cwnd = 16 MSS (unlike timeout, which resets cwnd to 1 MSS)."),
    _q("cs_networks", "computer_networks", "advanced",
       "In Selective Repeat ARQ with k-bit sequence numbers, what is the maximum sender window size to avoid sequence-number wraparound ambiguity?",
       ["2^k", "2^k - 1", "2^(k - 1)", "k"], 2,
       "Sender and receiver windows must satisfy W_s + W_r <= 2^k, yielding max W_s = 2^(k - 1)."),
    _q("cs_networks", "computer_networks", "advanced",
       "How many usable host IPv4 addresses exist in the CIDR subnet 192.168.16.0/22 (excluding network and broadcast addresses)?",
       ["254", "510", "1022", "1024"], 2,
       "A /22 mask leaves 32 - 22 = 10 host bits: 2^10 - 2 = 1022 usable hosts."),
    _q("cs_networks", "computer_networks", "intermediate",
       "Which transport protocol is connectionless and commonly used for real-time WebRTC media where low latency outweighs guaranteed retransmission?",
       ["TCP", "UDP", "ICMP", "ARP"], 1,
       "UDP avoids 3-way handshakes and head-of-line blocking, making it suited for live audio/video streams."),
    _q("cs_networks", "computer_networks", "basic",
       "At which OSI layer do IP routers forward packets based on logical IP addresses?",
       ["Physical Layer (Layer 1)", "Data Link Layer (Layer 2)", "Network Layer (Layer 3)", "Transport Layer (Layer 4)"], 2,
       "Routers operate at the Network Layer (Layer 3) using IP headers and routing tables."),
    _q("cs_networks", "computer_networks", "intermediate",
       "Which protocol resolves a known IPv4 address on a local Ethernet LAN to its corresponding hardware MAC address?",
       ["DNS", "ARP", "DHCP", "ICMP"], 1,
       "Address Resolution Protocol (ARP) broadcasts an IP query on the LAN to learn the target MAC address."),
    _q("cs_networks", "computer_networks", "advanced",
       "In IPv4 fragmentation, why is the Fragment Offset field measured in units of 8 bytes (64 bits)?",
       ["Because the 13-bit offset field covers up to 65,528 bytes when multiplied by 8, matching the 16-bit Total Length range", "Because Ethernet frames are 8 bytes long", "Because TCP headers are 8 bytes", "To encrypt packet payloads"], 0,
       "13 bits * 8 bytes = 2^16 bytes, allowing fragments across the full 65,535-byte IPv4 datagram size."),
    _q("cs_networks", "computer_networks", "intermediate",
       "Which port numbers are the standard defaults for HTTP and HTTPS respectively?",
       ["21 and 22", "80 and 443", "53 and 110", "8080 and 3306"], 1,
       "HTTP defaults to TCP port 80 and HTTPS (HTTP over TLS) defaults to TCP port 443."),
    _q("cs_networks", "computer_networks", "basic",
       "What is the primary role of the Domain Name System (DNS)?",
       ["Assigning MAC addresses to NICs", "Translating human-readable domain names into IP addresses", "Encrypting Wi-Fi traffic", "Compressing HTTP images"], 1,
       "DNS maps hostnames such as example.edu to routable IPv4/IPv6 addresses."),
    _q("cs_networks", "computer_networks", "advanced",
       "In Go-Back-N ARQ with k-bit sequence numbers, what is the maximum sender window size?",
       ["2^k", "2^k - 1", "2^(k - 1)", "1"], 1,
       "Because Go-Back-N's receiver window is 1, W_s <= 2^k - 1 avoids ambiguity if an ACK is lost."),
    _q("cs_networks", "computer_networks", "intermediate",
       "What does a TLS handshake accomplish before HTTPS application data is exchanged?",
       ["Authenticates the server (via certificates) and negotiates symmetric session keys", "Compresses HTML tags", "Replaces IP routing tables", "Converts TCP into UDP"], 0,
       "TLS verifies server identity via X.509 certificates and establishes encrypted session keys."),
    _q("cs_networks", "computer_networks", "basic",
       "Which network device forwards frames within a single LAN segment based on MAC address tables?",
       ["Hub", "Layer 2 Switch", "Repeater", "Modem"], 1,
       "A Layer 2 switch learns source MAC addresses per port and forwards frames selectively."),
    _q("cs_networks", "computer_networks", "advanced",
       "In CSMA/CD Ethernet, if round-trip propagation delay is 2*Tp and bandwidth is B, what minimum frame size L ensures collision detection before transmission finishes?",
       ["L >= 2 * Tp * B", "L >= Tp * B", "L <= 2 * Tp / B", "L >= B / Tp"], 0,
       "The sender must still be transmitting when the farthest collision signal returns after 2*Tp: L/B >= 2*Tp."),
    _q("cs_networks", "computer_networks", "intermediate",
       "What is the purpose of NAT (Network Address Translation) in home/campus routers?",
       ["Mapping multiple private LAN IPv4 addresses onto one or more public IPv4 addresses", "Replacing MAC addresses globally", "Increasing Wi-Fi radio frequency", "Disabling DNS caching"], 0,
       "NAT rewrites private source IP/port tuples to conserve public IPv4 addresses."),
    _q("cs_networks", "computer_networks", "engaging_wit",
       "Why did the UDP joke never care if you actually heard the punchline?",
       ["Because UDP is connectionless and fire-and-forget—it sends datagrams without waiting for ACKs or retransmitting lost ones", "Because UDP encrypts punchlines with RSA", "Because UDP buffers jokes for 3-way handshakes", "Because UDP only works over fiber cables"], 0,
       "Unlike TCP's reliable ACK-based delivery, UDP prioritizes low overhead and doesn't guarantee packet arrival."),

    # =========================================================================
    # CS: DISCRETE MATHEMATICS (15 questions)
    # =========================================================================
    _q("cs_discrete_math", "discrete_math", "advanced",
       "How many relations on a set A with |A| = n are BOTH reflexive and symmetric?",
       ["2^(n(n-1)/2)", "2^(n^2)", "2^(n(n+1)/2)", "2^(n-1)"], 0,
       "Diagonal pairs (a,a) are fixed to present (1 choice each); off-diagonal pairs form n(n-1)/2 symmetric pairs, each independently present or absent."),
    _q("cs_discrete_math", "discrete_math", "intermediate",
       "Which property does a relation R on set A require to be an equivalence relation?",
       ["Reflexive, Symmetric, and Transitive", "Reflexive, Antisymmetric, and Transitive", "Irreflexive and Symmetric", "Total and Functional"], 0,
       "Equivalence relations partition a set into disjoint classes via reflexivity, symmetry, and transitivity."),
    _q("cs_discrete_math", "discrete_math", "advanced",
       "By the Pigeonhole Principle, if 100 integers are chosen arbitrarily, how many are guaranteed to leave the same remainder when divided by 12?",
       ["At least 8", "At least 9", "At least 12", "At least 10"], 1,
       "There are 12 remainders (0..11). ceil(100 / 12) = 9 integers must share a remainder."),
    _q("cs_discrete_math", "discrete_math", "intermediate",
       "What is the contrapositive of the implication 'If a graph is a tree (P), then it has no cycles (Q)'?",
       ["If a graph has cycles, then it is not a tree", "If a graph has no cycles, then it is a tree", "If a graph is not a tree, then it has cycles", "A graph is a tree iff it has cycles"], 0,
       "The contrapositive of P -> Q is (~Q -> ~P), which is logically equivalent to P -> Q."),
    _q("cs_discrete_math", "discrete_math", "advanced",
       "In any connected planar graph with V >= 3 vertices, E edges, and F faces, Euler's formula states:",
       ["V - E + F = 2", "V + E - F = 2", "V - E - F = 1", "V + E + F = 2"], 0,
       "Euler's planar graph formula relates vertices, edges, and regions (including the outer unbounded face) by V - E + F = 2."),
    _q("cs_discrete_math", "discrete_math", "basic",
       "If set A has 4 elements, what is the cardinality of its power set P(A)?",
       ["8", "12", "16", "24"], 2,
       "A set of size n has 2^n subsets; 2^4 = 16."),
    _q("cs_discrete_math", "discrete_math", "intermediate",
       "A connected undirected graph has an Euler circuit (closed walk visiting every edge once) if and only if:",
       ["Every vertex has even degree", "Every vertex has odd degree", "It is complete", "It has no triangles"], 0,
       "Entering and leaving each vertex uses edges in pairs, requiring even degree at every vertex."),
    _q("cs_discrete_math", "discrete_math", "advanced",
       "What is the chromatic number of a bipartite graph with at least one edge?",
       ["1", "2", "3", "n"], 1,
       "Vertices partition into two independent sets, so 2 colors suffice and at least 2 are required for an edge."),
    _q("cs_discrete_math", "discrete_math", "intermediate",
       "How many distinct bit strings of length 8 contain the same number of 0s and 1s (four 0s and four 1s)?",
       ["56", "70", "128", "256"], 1,
       "C(8, 4) = 8! / (4! * 4!) = 70."),
    _q("cs_discrete_math", "discrete_math", "basic",
       "In propositional logic, De Morgan's Law states that `~(P AND Q)` is logically equivalent to:",
       ["(~P) OR (~Q)", "(~P) AND (~Q)", "P OR Q", "P -> Q"], 0,
       "Negating a conjunction distributes the negation and flips AND to OR."),
    _q("cs_discrete_math", "discrete_math", "advanced",
       "In the RSA cryptosystem with primes p = 5 and q = 11, what is Euler's totient phi(n) where n = p * q?",
       ["40", "44", "54", "55"], 0,
       "For distinct primes p, q, phi(p*q) = (p-1)(q-1) = 4 * 10 = 40."),
    _q("cs_discrete_math", "discrete_math", "intermediate",
       "By the Handshaking Lemma, in any undirected graph, the sum of all vertex degrees equals:",
       ["E", "2E", "V - 1", "V^2"], 1,
       "Every edge contributes 1 to the degree of each of its two endpoints, summing to 2E."),
    _q("cs_discrete_math", "discrete_math", "basic",
       "A function f: A -> B that is BOTH injective (one-to-one) and surjective (onto) is called:",
       ["Partial", "Bijective", "Symmetric", "Idempotent"], 1,
       "A bijection pairs every element of A uniquely with every element of B and admits an inverse."),
    _q("cs_discrete_math", "discrete_math", "advanced",
       "How many ways can 5 identical balls be distributed into 3 distinct boxes (boxes may be empty)?",
       ["15", "21", "35", "125"], 1,
       "By stars-and-bars: C(5 + 3 - 1, 3 - 1) = C(7, 2) = 21."),
    _q("cs_discrete_math", "discrete_math", "engaging_wit",
       "If 13 computer science students show up to a lab with only 12 birthdays-of-the-month options (Jan–Dec), what does the Pigeonhole Principle guarantee without peeking at IDs?",
       ["At least two students share a birth month", "Everyone was born in January", "Exactly two students share a day", "One student must drop the course"], 0,
       "With 13 students (pigeons) and 12 months (holes), at least one month must contain >= 2 students."),

    # =========================================================================
    # HISTORY: ANCIENT INDIAN HISTORY (15 questions)
    # =========================================================================
    _q("history", "ancient_indian_history", "intermediate",
       "Which Indus Valley Civilization site in Gujarat is renowned for its brick-lined tidal dockyard and maritime trade?",
       ["Kalibangan", "Lothal", "Rakhigarhi", "Banawali"], 1,
       "Lothal featured an engineered brick dockyard connected to the Sabarmati/Bhogavo channel for maritime commerce."),
    _q("history", "ancient_indian_history", "advanced",
       "Which Major Rock Edict of Emperor Ashoka expresses remorse over the Kalinga War and proclaims Dhamma-vijaya?",
       ["Major Rock Edict II", "Major Rock Edict VII", "Major Rock Edict XIII", "Pillar Edict I"], 2,
       "Major Rock Edict XIII recounts the Kalinga campaign (~261 BCE) and Ashoka's commitment to conquest by righteousness."),
    _q("history", "ancient_indian_history", "intermediate",
       "During whose reign in the Gupta Empire was Nalanda Mahavihara founded in Bihar?",
       ["Chandragupta I", "Samudragupta", "Kumaragupta I", "Skandagupta"], 2,
       "Tradition and Xuanzang's records credit Gupta ruler Kumaragupta I (5th century CE) with founding Nalanda."),
    _q("history", "ancient_indian_history", "basic",
       "Which ancient Indian text is the earliest compilation of Vedic hymns?",
       ["Samaveda", "Rigveda", "Yajurveda", "Atharvaveda"], 1,
       "The Rigveda is the oldest of the four Vedas, organized into 10 Mandalas."),
    _q("history", "ancient_indian_history", "advanced",
       "Who authored the treatise 'Arthashastra' on statecraft, economic policy, and administration during the Mauryan period?",
       ["Megasthenes", "Kautilya (Chanakya)", "Banabhatta", "Kalidasa"], 1,
       "Kautilya (Vishnugupta/Chanakya) compiled the Arthashastra as a foundational manual of Mauryan statecraft."),
    _q("history", "ancient_indian_history", "intermediate",
       "Who was the Greek ambassador sent by Seleucus I Nicator to Chandragupta Maurya's court, author of 'Indica'?",
       ["Fa-Hien", "Megasthenes", "Al-Biruni", "Herodotus"], 1,
       "Megasthenes resided at Pataliputra and documented Mauryan administration and society in Indica."),
    _q("history", "ancient_indian_history", "basic",
       "Which Harappan city is famous for the 'Great Bath', a large watertight stepped brick tank?",
       ["Harappa", "Mohenjo-daro", "Dholavira", "Chanhudaro"], 1,
       "Mohenjo-daro's citadel houses the Great Bath, lined with gypsum mortar and baked bricks."),
    _q("history", "ancient_indian_history", "advanced",
       "The Allahabad Pillar Inscription (Prayag Prashasti) praising Samudragupta's military campaigns was composed by:",
       ["Harishena", "Ravikirti", "Ashvaghosha", "Vishakhadatta"], 0,
       "Court poet Harishena composed the Sanskrit prashasti inscribed on the Ashokan pillar at Prayagraj."),
    _q("history", "ancient_indian_history", "intermediate",
       "Which Kushan emperor convened the Fourth Buddhist Council in Kashmir and patronized Mahayana Buddhism?",
       ["Kanishka", "Menander", "Pushyamitra Shunga", "Bimbisara"], 0,
       "Emperor Kanishka convened the Fourth Buddhist Council (~1st–2nd century CE) under Vasumitra and Ashvaghosha."),
    _q("history", "ancient_indian_history", "basic",
       "Where did Gautama Buddha deliver his first sermon ('Dhammacakkappavattana Sutta')?",
       ["Bodh Gaya", "Sarnath", "Kushinagar", "Lumbini"], 1,
       "After enlightenment at Bodh Gaya, Buddha delivered his first sermon at the Deer Park in Sarnath."),
    _q("history", "ancient_indian_history", "advanced",
       "Which Harappan city in Rann of Kutch is notable for its three-tier town division (Citadel, Middle Town, Lower Town) and sophisticated rainwater reservoirs?",
       ["Dholavira", "Ropar", "Surkotada", "Alamgirpur"], 0,
       "Dholavira stands out for its tripartite urban plan and stone-cut water conservation reservoirs."),
    _q("history", "ancient_indian_history", "intermediate",
       "Who was the Chinese Buddhist pilgrim who visited India during the reign of Chandragupta II (Vikramaditya)?",
       ["Xuanzang (Hiuen Tsang)", "Faxian (Fa-Hien)", "I-Tsing", "Marco Polo"], 1,
       "Faxian traveled across northern India between 399 and 414 CE during Chandragupta II's reign."),
    _q("history", "ancient_indian_history", "advanced",
       "Which dynasty ruled over the Deccan after the Mauryas and issued coins bearing legends in Prakrit as well as Satavahana rulers' metronymics (like Gautamiputra)?",
       ["Satavahanas", "Chalukyas", "Pallavas", "Rashtrakutas"], 0,
       "The Satavahana rulers, notably Gautamiputra Satakarni, used metronymic titles and dominated the Deccan."),
    _q("history", "ancient_indian_history", "basic",
       "Which classical Sanskrit astronomer-mathematician of the Gupta era authored 'Aryabhatiya' and explained solar/lunar eclipses scientifically?",
       ["Varahamihira", "Aryabhata", "Sushruta", "Patanjali"], 1,
       "Aryabhata (499 CE) authored Aryabhatiya, giving pi approximations, place-value notation, and eclipse geometry."),
    _q("history", "ancient_indian_history", "engaging_wit",
       "Why do archaeologists still envy Indus Valley town planners when modern cities flood after one heavy rain?",
       ["Harappan cities like Mohenjo-daro had covered street drains, inspection manholes, and brick soak-pits 4,500 years ago", "They built every house floating on boats", "They banned rain during monsoon", "They used stainless steel pipes"], 0,
       "Indus Valley urban engineering featured baked-brick covered drainage grids, corbelled culverts, and domestic bathroom chutes."),

    # =========================================================================
    # HISTORY: MEDIEVAL INDIAN HISTORY (15 questions)
    # =========================================================================
    _q("history", "medieval_indian_history", "intermediate",
       "Which Delhi Sultan introduced strict market price controls and cash salaries for a standing army?",
       ["Qutb ud-Din Aibak", "Alauddin Khalji", "Firoz Shah Tughlaq", "Ibrahim Lodi"], 1,
       "Alauddin Khalji regulated grain, cloth, and horse markets via Diwan-i-Riyasat to sustain a large military."),
    _q("history", "medieval_indian_history", "advanced",
       "Which ruler of the Vijayanagara Empire authored the Telugu work 'Amuktamalyada' and patronized the Ashtadiggajas?",
       ["Harihara I", "Deva Raya II", "Krishnadevaraya", "Rama Raya"], 2,
       "Krishnadevaraya of the Tuluva dynasty composed Amuktamalyada and presided over Vijayanagara's cultural zenith."),
    _q("history", "medieval_indian_history", "intermediate",
       "Who introduced the 'Mansabdari' graded civil-military administrative system in the Mughal Empire?",
       ["Babur", "Akbar", "Shah Jahan", "Aurangzeb"], 1,
       "Akbar instituted the Mansabdari system (with Zat and Sawar ranks) to organize imperial nobility and cavalry."),
    _q("history", "medieval_indian_history", "basic",
       "Which ruler founded the Sur Empire and built the Grand Trunk Road network from Bengal to Peshawar?",
       ["Humayun", "Sher Shah Suri", "Akbar", "Bahadur Shah"], 1,
       "Sher Shah Suri modernized currency (silver Rupiya), postal sarais, and highway infrastructure."),
    _q("history", "medieval_indian_history", "advanced",
       "Which Chola ruler led a naval expedition across the Bay of Bengal against the Srivijaya kingdom in Southeast Asia?",
       ["Rajaraja Chola I", "Rajendra Chola I", "Kulothunga Chola I", "Aditya I"], 1,
       "Rajendra Chola I expanded Chola maritime power overseas in 1025 CE and founded Gangaikonda Cholapuram."),
    _q("history", "medieval_indian_history", "intermediate",
       "Who was the famous Moroccan traveler who served as Qazi in Delhi under Muhammad bin Tughlaq and wrote the 'Rihla'?",
       ["Al-Biruni", "Ibn Battuta", "Abdur Razzaq", "Niccolò de' Conti"], 1,
       "Ibn Battuta arrived in India in 1333 CE and chronicled Tughlaq court life in his travelogue Rihla."),
    _q("history", "medieval_indian_history", "basic",
       "In which year was the First Battle of Panipat fought between Babur and Ibrahim Lodi?",
       ["1191", "1526", "1556", "1761"], 1,
       "Babur's victory at Panipat in April 1526 established Mughal rule in northern India."),
    _q("history", "medieval_indian_history", "advanced",
       "What were the two prominent taxes—representing 1/4th and 1/10th of revenue assessment—collected by the Maratha administration?",
       ["Zakat and Khums", "Chauth and Sardeshmukhi", "Jizya and Kharaj", "Diwani and Nizamat"], 1,
       "Chauth (25%) and Sardeshmukhi (additional 10% hereditary levy) formed key Maratha fiscal streams."),
    _q("history", "medieval_indian_history", "intermediate",
       "Which Mughal emperor built the Buland Darwaza at Fatehpur Sikri to commemorate his Gujarat victory?",
       ["Babur", "Akbar", "Jahangir", "Shah Jahan"], 1,
       "Akbar erected Fatehpur Sikri and its towering Buland Darwaza gateway."),
    _q("history", "medieval_indian_history", "basic",
       "Which Sufi order in medieval India was popularized by Khwaja Moinuddin Chishti of Ajmer?",
       ["Naqshbandi", "Chishti", "Suhrawardi", "Qadiri"], 1,
       "The Chishti order emphasized devotion, music (sama), and service to all irrespective of status."),
    _q("history", "medieval_indian_history", "advanced",
       "What was the 'Iqta' system implemented during the Delhi Sultanate?",
       ["Assignment of territorial revenue rights to military commanders in lieu of salary", "A maritime customs tariff", "A Sanskrit poetic meter", "Hereditary temple land grants"], 0,
       "Muqtis/Iqtadars collected land revenue to maintain troops and remit surplus (fawazil) to the Sultan."),
    _q("history", "medieval_indian_history", "intermediate",
       "Who composed the 'Akbarnama' and its administrative volume 'Ain-i-Akbari'?",
       ["Faizi", "Abul Fazl", "Birbal", "Badauni"], 1,
       "Court historian Abul Fazl authored the three-volume Akbarnama documenting Akbar's reign and governance."),
    _q("history", "medieval_indian_history", "basic",
       "Which architectural monument in Agra was commissioned by Shah Jahan in 1632?",
       ["Red Fort", "Taj Mahal", "Qutub Minar", "Gol Gumbaz"], 1,
       "Shah Jahan commissioned the Taj Mahal as a white-marble mausoleum for Mumtaz Mahal."),
    _q("history", "medieval_indian_history", "advanced",
       "Which 1565 battle severely weakened the Vijayanagara Empire against a coalition of Deccan Sultanates?",
       ["Battle of Talikota (Rakshasa-Tangadi)", "Battle of Haldighati", "Battle of Khanwa", "Battle of Chausa"], 0,
       "The Battle of Talikota (1565) resulted in the defeat of Rama Raya and the sack of Vijayanagara."),
    _q("history", "medieval_indian_history", "engaging_wit",
       "Why did Muhammad bin Tughlaq's copper-token currency experiment fail faster than an unbacked meme coin?",
       ["Because without anti-counterfeit mint controls, households began forging copper coins in their own backyards and paying taxes with them", "Because copper melted in Delhi's summer", "Because merchants refused all metal coins", "Because silver was banned worldwide"], 0,
       "Tughlaq assigned silver face value to brass/copper tokens without securing exclusive minting, causing widespread forgery."),

    # =========================================================================
    # HISTORY: MODERN INDIAN & WORLD HISTORY (16 questions)
    # =========================================================================
    _q("history", "modern_indian_history", "intermediate",
       "Which British Act ended the rule of the East India Company and transferred governance directly to the British Crown in 1858?",
       ["Regulating Act of 1773", "Charter Act of 1833", "Government of India Act, 1858", "Indian Councils Act, 1909"], 2,
       "Passed after the Revolt of 1857, the Act of 1858 replaced Company rule with the Crown and Secretary of State for India."),
    _q("history", "modern_indian_history", "basic",
       "In which year did Mahatma Gandhi lead the Dandi Salt March to launch the Civil Disobedience Movement?",
       ["1920", "1930", "1942", "1947"], 1,
       "The Dandi March took place from March 12 to April 6, 1930."),
    _q("history", "modern_indian_history", "advanced",
       "At which session of the Indian National Congress (1929) was 'Purna Swaraj' (Complete Independence) declared under Jawaharlal Nehru's presidency?",
       ["Calcutta Session", "Lahore Session", "Karachi Session", "Tripuri Session"], 1,
       "The Lahore Session (December 1929) adopted Purna Swaraj and designated January 26, 1930 as Independence Day."),
    _q("history", "modern_indian_history", "intermediate",
       "Which system introduced 'Dyarchy' (dividing provincial subjects into Reserved and Transferred) in British India?",
       ["Morley-Minto Reforms (1909)", "Montagu-Chelmsford Reforms / Government of India Act, 1919", "Government of India Act, 1935", "Indian Independence Act, 1947"], 1,
       "The 1919 Act introduced dyarchy at the provincial level before the 1935 Act replaced it with provincial autonomy."),
    _q("history", "modern_indian_history", "basic",
       "Who gave the famous call 'Do or Die' during the Quit India Movement in August 1942?",
       ["Subhas Chandra Bose", "Mahatma Gandhi", "Bal Gangadhar Tilak", "Sardar Vallabhbhai Patel"], 1,
       "Gandhi delivered the 'Do or Die' speech at Gowalia Tank Maidan, Bombay on August 8, 1942."),
    _q("history", "modern_indian_history", "advanced",
       "Who founded the 'Servants of India Society' in 1905 to train national missionaries for social and political service?",
       ["Gopal Krishna Gokhale", "Dadabhai Naoroji", "Lala Lajpat Rai", "Annie Besant"], 0,
       "Gopal Krishna Gokhale established the Servants of India Society in Pune in 1905."),
    _q("history", "modern_indian_history", "intermediate",
       "Which governor-general introduced the Permanent Settlement (Zamindari system) in Bengal in 1793?",
       ["Warren Hastings", "Lord Cornwallis", "Lord Wellesley", "Lord Dalhousie"], 1,
       "Lord Cornwallis enacted the Permanent Settlement across Bengal, Bihar, and Orissa in 1793."),
    _q("history", "modern_indian_history", "basic",
       "Who chaired the Drafting Committee of the Constitution of India?",
       ["Dr. Rajendra Prasad", "Dr. B. R. Ambedkar", "Sardar Vallabhbhai Patel", "B. N. Rau"], 1,
       "Dr. B. R. Ambedkar chaired the seven-member Drafting Committee formed in August 1947."),
    _q("history", "world_history", "intermediate",
       "Which 1789 document adopted by France's National Constituent Assembly proclaimed civic equality and popular sovereignty?",
       ["Magna Carta", "Declaration of the Rights of Man and of the Citizen", "Treaty of Westphalia", "Bill of Rights of 1689"], 1,
       "Adopted in August 1789 during the French Revolution, it established universal civil rights."),
    _q("history", "world_history", "advanced",
       "Which 1944 Allied conference established the International Monetary Fund (IMF) and the World Bank?",
       ["Yalta Conference", "Potsdam Conference", "Bretton Woods Conference", "San Francisco Conference"], 2,
       "Delegates from 44 nations met at Bretton Woods, New Hampshire in July 1944 to build the post-WWII monetary order."),
    _q("history", "world_history", "basic",
       "In which European country did the Industrial Revolution first begin in the mid-to-late 18th century?",
       ["France", "Great Britain", "Germany", "Italy"], 1,
       "Britain's coal/iron deposits, mechanized textiles, and steam power sparked the Industrial Revolution."),
    _q("history", "world_history", "intermediate",
       "Which German inventor's movable-type printing press (~1440s) transformed literacy and the spread of Renaissance ideas across Europe?",
       ["Johannes Gutenberg", "Galileo Galilei", "Martin Luther", "Leonardo da Vinci"], 0,
       "Gutenberg's metal movable-type press made books widely affordable across Europe."),
    _q("history", "world_history", "advanced",
       "Which 1648 peace settlement ended the Thirty Years' War and helped define modern state sovereignty?",
       ["Treaty of Utrecht", "Peace of Westphalia", "Congress of Vienna", "Treaty of Tordesillas"], 1,
       "The Peace of Westphalia (1648) established principles of territorial sovereignty in European diplomacy."),
    _q("history", "world_history", "basic",
       "In which year did the Berlin Wall fall, symbolizing the end of Cold War division in Europe?",
       ["1979", "1989", "1991", "1995"], 1,
       "The Berlin Wall opened on November 9, 1989."),
    _q("history", "world_history", "engaging_wit",
       "Contrary to cartoons calling him 'tiny', Napoleon Bonaparte was ~5'6\"–5'7\" (average for his era). What measurement mix-up created the myth?",
       ["Pre-metric French inches (pouces) were longer than English inches, making '5 feet 2 French inches' sound short in Britain", "He wore shrinking boots at Waterloo", "Painters stood 200 meters away", "He lost height under the Treaty of Amiens"], 0,
       "French 5'2\" translated to ~5'6\"–5'7\" in English units, but British satirists ran with the literal number."),
    _q("history", "world_history", "engaging_wit",
       "Which 1896 conflict holds the record as the shortest war in history, wrapping up in roughly 38–45 minutes?",
       ["Hundred Years' War", "Anglo-Zanzibar War", "Seven Weeks' War", "Crimean War"], 1,
       "British naval bombardment ended the Anglo-Zanzibar succession clash on August 27, 1896 in under 45 minutes."),

    # =========================================================================
    # SCIENCE (PHYSICS, CHEMISTRY, BIOLOGY - 15 questions)
    # =========================================================================
    _q("science", "physics", "advanced",
       "A reversible Carnot engine operates between a hot reservoir at 600 K and a cold reservoir at 300 K. What is its maximum theoretical efficiency?",
       ["25%", "50%", "66.7%", "100%"], 1,
       "eta = 1 - T_c / T_h = 1 - 300/600 = 0.5 = 50%."),
    _q("science", "physics", "intermediate",
       "According to Faraday's Law of Electromagnetic Induction, the magnitude of induced EMF in a closed loop is proportional to:",
       ["The constant magnetic field strength alone", "The time rate of change of magnetic flux through the loop", "The resistance of the wire", "The square of wire length"], 1,
       "EMF = -d(Phi_B)/dt; changing magnetic flux induces voltage."),
    _q("science", "physics", "basic",
       "What is the SI unit of electrical capacitance?",
       ["Henry", "Farad", "Tesla", "Weber"], 1,
       "Capacitance is measured in Farads (1 F = 1 Coulomb / Volt)."),
    _q("science", "physics", "advanced",
       "In the photoelectric effect, increasing the intensity of monochromatic light above the threshold frequency increases:",
       ["The stopping potential", "The maximum kinetic energy per photoelectron", "The photoelectric current (number of emitted electrons per second)", "The work function of the metal"], 2,
       "Higher intensity supplies more photons per second, ejecting more electrons; energy per electron depends on frequency."),
    _q("science", "physics", "intermediate",
       "If the distance between two point masses is doubled, the gravitational force between them becomes:",
       ["Half as strong", "One-fourth as strong", "Twice as strong", "Four times as strong"], 1,
       "By Newton's inverse-square law F ∝ 1/r^2, doubling r reduces F by 2^2 = 4."),
    _q("science", "chemistry", "basic",
       "Which subatomic particle uniquely defines the atomic number and chemical identity of an element?",
       ["Neutron", "Proton", "Valence electron", "Positron"], 1,
       "Atomic number Z equals proton count in the nucleus."),
    _q("science", "chemistry", "intermediate",
       "What is the pH of a neutral aqueous solution at 25 °C (where Kw = 1.0 × 10^-14)?",
       ["0", "7", "10", "14"], 1,
       "[H+] = 10^-7 M gives pH = -log10(10^-7) = 7."),
    _q("science", "chemistry", "advanced",
       "According to Le Chatelier's Principle, increasing total pressure on the equilibrium N2(g) + 3H2(g) ⇌ 2NH3(g) shifts the reaction:",
       ["Toward the left (reactants)", "Toward the right (more NH3, fewer gas moles)", "No shift occurs", "Stops the reaction completely"], 1,
       "Higher pressure favors the side with fewer gas molecules (4 moles reactants -> 2 moles NH3)."),
    _q("science", "chemistry", "intermediate",
       "Which intermolecular interaction explains water's unusually high boiling point compared to H2S?",
       ["Hydrogen bonding", "Ionic lattice bonding", "Metallic bonding", "Nuclear forces"], 0,
       "Strong O-H···O hydrogen bonds between water molecules require extra thermal energy to break."),
    _q("science", "chemistry", "engaging_wit",
       "Why should you never trust atoms when they tell you a story in chemistry class?",
       ["Because they literally make up everything—and donate or share electrons just to feel stable", "Because protons have negative charge", "Because covalent bonds violate mass conservation", "Because noble gases explode in water"], 0,
       "Atoms constitute all ordinary matter and bond by transferring or sharing valence electrons."),
    _q("science", "biology", "intermediate",
       "During DNA replication, why is the lagging strand synthesized discontinuously as Okazaki fragments?",
       ["DNA polymerase can only add nucleotides in the 5' to 3' direction", "RNA primase cannot bind template strands", "Helicase unwinds one base per minute", "Fragments prevent all mutations"], 0,
       "All DNA polymerases extend strictly 5' -> 3', forcing backward synthesis in fragments on the antiparallel template."),
    _q("science", "biology", "basic",
       "Which eukaryotic organelle is responsible for aerobic ATP synthesis via oxidative phosphorylation?",
       ["Golgi apparatus", "Mitochondrion", "Lysosome", "Ribosome"], 1,
       "Mitochondria generate most cellular ATP across their inner cristae membranes."),
    _q("science", "biology", "advanced",
       "In the Hershey-Chase (1952) bacteriophage experiment, which radioactive isotope labeled viral DNA to prove DNA is the genetic material?",
       ["35S (Sulfur-35)", "32P (Phosphorus-32)", "14C (Carbon-14)", "131I (Iodine-131)"], 1,
       "DNA contains phosphorus (absent in most proteins), whereas 35S labeled viral protein coats."),
    _q("science", "biology", "intermediate",
       "Which process produces mRNA from a DNA template inside the nucleus?",
       ["Translation", "Transcription", "Replication", "Glycolysis"], 1,
       "RNA polymerase transcribes a complementary mRNA strand from DNA."),
    _q("science", "biology", "basic",
       "Which blood vessels carry oxygenated blood away from the heart's left ventricle to systemic tissues?",
       ["Veins", "Arteries (beginning with the Aorta)", "Lymphatics", "Venules"], 1,
       "Arteries carry blood away from the heart under high pressure; the aorta supplies systemic circulation."),

    # =========================================================================
    # QUANTITATIVE & LOGICAL APTITUDE (15 questions)
    # =========================================================================
    _q("aptitude", "aptitude", "advanced",
       "A fair coin is tossed 4 times independently. What is the probability of obtaining AT LEAST two consecutive heads?",
       ["5/16", "8/16", "11/16", "7/16"], 1,
       "Out of 16 outcomes, F_6 = 8 sequences have no consecutive heads, leaving 16 - 8 = 8 outcomes (8/16 = 1/2)."),
    _q("aptitude", "aptitude", "advanced",
       "What is the units (last) digit of 7^2026?",
       ["1", "3", "7", "9"], 3,
       "Powers of 7 cycle every 4 (7, 9, 3, 1). Since 2026 mod 4 = 2, the units digit matches 7^2 -> 9."),
    _q("aptitude", "aptitude", "intermediate",
       "Pipe A fills a tank in 12 hours and Pipe B fills it in 15 hours. If both open together, how long does it take to fill the tank?",
       ["6 hours", "6 hours 40 minutes", "7 hours 30 minutes", "8 hours"], 1,
       "Combined rate = 1/12 + 1/15 = 9/60 = 3/20 per hour -> 20/3 = 6 hours 40 minutes."),
    _q("aptitude", "aptitude", "basic",
       "A train 150 meters long passes a stationary pole in 10 seconds. What is its speed in km/h?",
       ["36 km/h", "45 km/h", "54 km/h", "60 km/h"], 2,
       "Speed = 150 / 10 = 15 m/s = 15 * (18/5) = 54 km/h."),
    _q("aptitude", "aptitude", "intermediate",
       "If the price of an item rises by 25%, by what percentage must consumption drop to keep total expenditure unchanged?",
       ["15%", "20%", "25%", "33.3%"], 1,
       "Reduction = 25 / (100 + 25) * 100 = 20%."),
    _q("aptitude", "aptitude", "advanced",
       "In how many ways can 4 boys and 3 girls sit in a row so that NO two girls sit adjacent to each other?",
       ["144", "720", "1440", "2880"], 2,
       "Arrange 4 boys in 4! = 24 ways, creating 5 gaps; place 3 girls in P(5,3) = 60 ways -> 24 * 60 = 1440."),
    _q("aptitude", "aptitude", "intermediate",
       "The average age of 5 students is 20 years. When a 6th student joins, the average rises to 21 years. What is the 6th student's age?",
       ["24", "25", "26", "27"], 2,
       "New sum = 6 * 21 = 126; old sum = 5 * 20 = 100; 6th age = 26."),
    _q("aptitude", "aptitude", "basic",
       "What is the next term in the sequence: 3, 7, 15, 31, 63, ...?",
       ["95", "125", "127", "129"], 2,
       "Each term doubles the previous and adds 1: 63 * 2 + 1 = 127."),
    _q("aptitude", "aptitude", "advanced",
       "Two dice are rolled simultaneously. What is the probability that the sum of the faces is a prime number?",
       ["5/12", "7/12", "1/2", "1/3"], 0,
       "Prime sums (2,3,5,7,11) occur in 1+2+4+6+2 = 15 out of 36 outcomes -> 15/36 = 5/12."),
    _q("aptitude", "aptitude", "intermediate",
       "A sum of money doubles in 8 years at simple interest. What is the annual rate of interest?",
       ["10%", "12.5%", "15%", "8%"], 1,
       "SI = P = P * R * 8 / 100 -> R = 100 / 8 = 12.5%."),
    _q("aptitude", "aptitude", "basic",
       "If A : B = 2 : 3 and B : C = 4 : 5, what is A : B : C?",
       ["8 : 12 : 15", "2 : 3 : 5", "4 : 6 : 15", "6 : 9 : 10"], 0,
       "Scale A:B by 4 -> 8:12 and B:C by 3 -> 12:15, giving 8 : 12 : 15."),
    _q("aptitude", "aptitude", "intermediate",
       "In a certain code, `EXAM` is shifted by +1 per letter to `FYBN`. How is `TEST` coded?",
       ["UFTU", "SDSS", "UFUT", "VGTU"], 0,
       "Shifting T(+1)=U, E(+1)=F, S(+1)=T, T(+1)=U yields UFTU."),
    _q("aptitude", "aptitude", "advanced",
       "All A are B. Some B are C. Which conclusion definitely follows?",
       ["All A are C", "Some A are C", "Some B are A", "No A is C"], 2,
       "Since All A are B (assuming non-empty A), at least some B must be A; C's overlap with A is undetermined."),
    _q("aptitude", "aptitude", "basic",
       "A shopkeeper sells an article for ₹540 at a 10% loss. What was its cost price?",
       ["₹580", "₹594", "₹600", "₹620"], 2,
       "0.90 * CP = 540 -> CP = 540 / 0.9 = ₹600."),
    _q("aptitude", "aptitude", "engaging_wit",
       "A snail climbs 3 m up a 10 m well each day and slides down 2 m every night. On which day does it finally reach the top without sliding back?",
       ["Day 8", "Day 9", "Day 10", "Day 7"], 0,
       "After 7 full day-night cycles it sits at 7 m; on Day 8 it climbs 3 m to reach 10 m and escapes!"),
]

# Domain family groups for strict within-domain expansion (NEVER crosses CS <-> History)
CS_DOMAINS = {"cs_dsa", "cs_programming", "cs_os", "cs_dbms", "cs_networks", "cs_discrete_math"}


def classify_subject_and_topic(subject: str, topic: Optional[str] = None) -> Tuple[str, Optional[str]]:
    """Classify subject + topic strictly into (domain, preferred_subtopic)."""
    text = f"{subject or ''} {topic or ''}".lower()

    # 1. History & Humanities (check before CS tokens like 'c' or 'os')
    if any(k in text for k in ("history", "ancient", "medieval", "modern india", "world war", "harappa", "indus", "maurya", "ashoka", "gupta", "mughal", "sultanate", "vijayanagara", "1857", "gandhi", "renaissance", "french revolution")):
        if any(k in text for k in ("ancient", "indus", "harappa", "vedic", "maurya", "ashoka", "gupta", "buddha")):
            return ("history", "ancient_indian_history")
        if any(k in text for k in ("medieval", "sultanate", "khalji", "tughlaq", "mughal", "akbar", "vijayanagara", "maratha", "chola", "sufi")):
            return ("history", "medieval_indian_history")
        if any(k in text for k in ("world", "europe", "french", "industrial", "berlin", "bretton", "napoleon", "renaissance", "war")):
            return ("history", "world_history")
        if any(k in text for k in ("modern", "1857", "gandhi", "dandi", "congress", "independence", "british", "swaraj")):
            return ("history", "modern_indian_history")
        return ("history", None)

    # 2. Science
    if any(k in text for k in ("physics", "carnot", "thermodynamics", "electromagnet", "quantum", "optics")):
        return ("science", "physics")
    if any(k in text for k in ("chemistry", "organic", "periodic", "equilibrium", "acid", "ph", "atomic")):
        return ("science", "chemistry")
    if any(k in text for k in ("biology", "dna", "genetics", "cell", "mitochondria", "anatomy", "botany")):
        return ("science", "biology")
    if "science" in text and "computer" not in text and "data science" not in text:
        return ("science", None)

    # 3. Aptitude / Reasoning
    if any(k in text for k in ("aptitude", "reasoning", "quantitative", "logical", "math puzzle", "verbal")):
        return ("aptitude", "aptitude")

    # 4. CS Sub-domains
    if any(k in text for k in ("operating system", "os ", " os", "scheduling", "deadlock", "paging", "virtual memory", "semaphore", "process")):
        return ("cs_os", "operating_systems")
    if any(k in text for k in ("dbms", "database", "sql", "normalization", "bcnf", "acid", "transaction", "relational")):
        return ("cs_dbms", "dbms")
    if any(k in text for k in ("network", "tcp", "udp", "subnet", "cidr", "routing", "osi", "http", "dns", "arp")):
        return ("cs_networks", "computer_networks")
    if any(k in text for k in ("discrete math", "discrete", "logic", "combinatorics", "pigeonhole", "chromatic", "set theory")):
        return ("cs_discrete_math", "discrete_math")
    if any(k in text for k in ("python", "c++", "c programming", "programming", "pointers", "memory allocation", "oop")):
        return ("cs_programming", "c_cpp_python")

    # 5. DSA / Algorithms subtopics
    if any(k in text for k in ("linked list", "linked", "singly", "doubly", "circular list")):
        return ("cs_dsa", "linked_list")
    if any(k in text for k in ("stack", "queue", "array", "deque", "postfix", "infix")):
        return ("cs_dsa", "arrays_stacks_queues")
    if any(k in text for k in ("tree", "bst", "avl", "heap", "graph", "bfs", "dfs", "dijkstra", "mst", "kruskal")):
        return ("cs_dsa", "trees_graphs")
    if any(k in text for k in ("sort", "search", "algorithm", "complexity", "quicksort", "mergesort", "dynamic programming", "greedy", "master theorem")):
        return ("cs_dsa", "sorting_algorithms")
    if any(k in text for k in ("data structure", "dsa", "computer science", "cs")):
        return ("cs_dsa", None)

    # Default safe academic fallback (CS DSA)
    return ("cs_dsa", None)


def _generate_extra_cs_dsa_questions(subtopic: Optional[str], difficulty: str, count_needed: int) -> List[dict]:
    """Generate additional verified, unique CS/DSA questions without leaving the CS domain."""
    items: List[dict] = []
    if subtopic == "linked_list":
        for i, n in enumerate((8, 12, 16, 20, 25, 32, 40, 50, 64, 100)):
            if len(items) >= count_needed:
                break
            items.append({
                "question": f"A singly linked list contains {n} nodes without a tail pointer. How many pointer hops from head are required in the worst case to reach the last node?",
                "options": [f"{n - 1}", f"{n}", f"{n // 2}", "1"],
                "correct_index": 0,
                "explanation": f"Starting from node 1 (head), traversing p = p->next exactly {n - 1} times reaches node {n}.",
            })
            if len(items) < count_needed:
                items.append({
                    "question": f"In a doubly linked list with {n} nodes, how many link fields (next/prev) are stored across all nodes in total?",
                    "options": [f"{n}", f"{2 * n}", f"{n - 1}", f"{2 * n - 1}"],
                    "correct_index": 1,
                    "explanation": f"Each of the {n} nodes stores 2 pointers (prev and next), totaling {2 * n} pointer fields.",
                })
    else:
        for k in (3, 4, 5, 6, 7, 8):
            if len(items) >= count_needed:
                break
            nodes = 2 ** k - 1
            items.append({
                "question": f"A full binary tree has height h = {k - 1} (root at height 0). What is its exact total node count?",
                "options": [f"{nodes - 1}", f"{nodes}", f"{nodes + 1}", f"{2 * k}"],
                "correct_index": 1,
                "explanation": f"A full binary tree of height {k - 1} contains 2^{k} - 1 = {nodes} nodes.",
            })
            if len(items) < count_needed:
                items.append({
                    "question": f"How many comparisons does binary search need in the worst case on a sorted array of {2**k} elements?",
                    "options": [f"{k}", f"{k + 1}", f"{2**k}", f"{k - 1}"],
                    "correct_index": 1,
                    "explanation": f"At most floor(log2({2**k})) + 1 = {k + 1} comparisons are required.",
                })

    if difficulty == "engaging_wit":
        for item in items:
            item["question"] = f"[Quick Brain Teaser] {item['question']}"
    return items[:count_needed]


async def _generate_via_gemini(
    subject: str,
    topic: Optional[str],
    num_questions: int,
    difficulty_level: str,
    api_key: str,
) -> Optional[List[dict]]:
    """Call Gemini 2.5 Flash REST API for strict subject + topic MCQs when GEMINI_API_KEY is set."""
    difficulty_guidance = {
        "basic": "Basic: direct foundational definitions and core concepts.",
        "intermediate": "Intermediate: university exam application, code/concept analysis, and worked problems.",
        "advanced": (
            "Advanced (Conceptual): deep multi-step analytical problems, pointer/code traces, "
            "asymptotic complexity proofs, tricky edge cases, and subtle university-exam scenarios."
        ),
        "engaging_wit": (
            "Engaging / Light Wit: 100% factually accurate, curriculum-valid questions "
            "framed with clever, lighthearted academic humor (never inaccurate trivia)."
        ),
    }.get(difficulty_level, "Intermediate: university exam application and analysis.")

    topic_clause = f" and specific Topic: '{topic}'" if topic and topic.strip() else ""
    prompt = (
        f"You are an expert university professor.\n"
        f"Generate exactly {num_questions} distinct, non-repetitive multiple-choice questions "
        f"STRICTLY on Subject: '{subject}'{topic_clause}.\n"
        f"CRITICAL RULE: NEVER include questions from unrelated subjects or domains.\n"
        f"Target Difficulty Style: {difficulty_guidance}\n\n"
        f"Return ONLY a JSON array of objects with exact keys:\n"
        f'- "question": string\n'
        f'- "options": array of exactly 4 distinct answer strings\n'
        f'- "correct_index": integer (0, 1, 2, or 3)\n'
        f'- "explanation": string (step-by-step justification)\n'
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35, "responseMimeType": "application/json"},
    }

    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                logger.warning("Gemini API returned status %s", resp.status_code)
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


def _rank_candidates(candidates: List[dict], query_words: List[str], preferred_subtopic: Optional[str], canonical_diff: str) -> List[dict]:
    """Score and sort domain-filtered candidates by subtopic, keywords, and difficulty."""
    scored: List[Tuple[float, dict]] = []
    for item in candidates:
        score = 0.0
        if preferred_subtopic and item["subtopic"] == preferred_subtopic:
            score += 20.0
        if item["difficulty"] == canonical_diff:
            score += 5.0
        elif canonical_diff == "advanced" and item["difficulty"] == "intermediate":
            score += 2.0
        elif canonical_diff == "intermediate" and item["difficulty"] == "advanced":
            score += 1.5

        q_lower = item["question"].lower()
        for w in query_words:
            if len(w) >= 3 and w in q_lower:
                score += 1.5
        scored.append((score, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [pair[1] for pair in scored]


async def generate_questions(
    subject: str,
    num_questions: int = 10,
    difficulty_level: str = "intermediate",
    topic: Optional[str] = None,
) -> Dict[str, object]:
    """Generate accurate, strictly domain-isolated MCQs matching subject, topic, and difficulty."""
    clean_subject = (subject or "General Computer Science").strip()
    clean_topic = topic.strip() if topic and topic.strip() else None
    count = max(1, min(int(num_questions or 10), 50))
    raw_diff = (difficulty_level or "intermediate").strip().lower()
    if raw_diff not in VALID_DIFFICULTIES:
        raw_diff = "intermediate"
    canonical_diff = DIFFICULTY_BANK_ALIASES.get(raw_diff, "intermediate")

    # 1. Try Gemini if GEMINI_API_KEY is configured
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        ai_questions = await _generate_via_gemini(clean_subject, clean_topic, count, canonical_diff, api_key)
        if ai_questions and len(ai_questions) >= count:
            return {
                "subject": clean_subject,
                "topic": clean_topic,
                "difficulty_level": canonical_diff,
                "source": "gemini-2.5-flash",
                "questions": ai_questions[:count],
            }

    # 2. Strict domain classification & isolation
    domain, preferred_subtopic = classify_subject_and_topic(clean_subject, clean_topic)
    query_words = [w for w in re.split(r"[^a-z0-9+]+", f"{clean_subject} {clean_topic or ''}".lower()) if len(w) >= 2]

    # Tier 1: Exact subtopic (if specified)
    # Tier 2: Same exact domain
    # Tier 3: Only within the SAME broader family (CS <-> CS only, History <-> History only, Science <-> Science only)
    same_domain_items = [q for q in RESEARCHED_QUESTION_BANK if q["domain"] == domain]
    ranked_primary = _rank_candidates(same_domain_items, query_words, preferred_subtopic, canonical_diff)

    selected: List[dict] = []
    seen_q = set()

    def _add_items(items: List[dict]):
        for item in items:
            if len(selected) >= count:
                break
            q_key = item["question"].strip().lower()
            if q_key in seen_q:
                continue
            seen_q.add(q_key)
            selected.append({
                "question": item["question"],
                "options": list(item["options"]),
                "correct_index": item["correct_index"],
                "explanation": item["explanation"],
            })

    # If preferred_subtopic is set, consume exact subtopic items first before other items in same domain
    if preferred_subtopic:
        subtopic_items = [q for q in ranked_primary if q["subtopic"] == preferred_subtopic]
        _add_items(subtopic_items)

        # For Linked List / DSA large counts (>16), generate extra on-topic algorithmic questions before touching other DSA subtopics
        if len(selected) < count and domain == "cs_dsa":
            _add_items(_generate_extra_cs_dsa_questions(preferred_subtopic, canonical_diff, count - len(selected)))

    # Remaining items in the exact same domain (e.g., other DSA topics for Data Structures, or other History eras for History)
    if len(selected) < count:
        _add_items(ranked_primary)

    # Broader domain family ONLY (never mix CS with History or Science!)
    if len(selected) < count and domain in CS_DOMAINS:
        other_cs = _rank_candidates(
            [q for q in RESEARCHED_QUESTION_BANK if q["domain"] in CS_DOMAINS and q["domain"] != domain],
            query_words,
            None,
            canonical_diff,
        )
        _add_items(other_cs)

    if len(selected) < count and domain == "cs_dsa":
        _add_items(_generate_extra_cs_dsa_questions(preferred_subtopic, canonical_diff, count - len(selected)))

    return {
        "subject": clean_subject,
        "topic": clean_topic,
        "difficulty_level": canonical_diff,
        "source": "researched_bank",
        "questions": selected[:count],
    }
