// The C++ library's operator new can throw; this build has no exceptions, so running out of memory just stops it.
#include <cstddef>
#include <cstdlib>
extern "C" {
void* __cxa_allocate_exception(size_t) { abort(); }
void  __cxa_throw(void*, void*, void (*)(void*)) { abort(); }
}
// Never called: thread-local destructors (the module lives as long as the page's worker) and tablebase mapping.
extern "C" {
int __cxa_thread_atexit(void (*)(void*), void*, void*) { return 0; }
int madvise(void*, size_t, int) { return 0; }
}
