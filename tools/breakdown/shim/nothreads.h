// Single-threaded stand-ins for the parts of <thread>, <mutex> and <condition_variable> that the engine names.
// wasm has one thread here: nothing ever waits.
#pragma once
#include <__config>
#include <cstddef>
#include <utility>
namespace std {
struct mutex { void lock() {} void unlock() {} bool try_lock() { return true; } };
template <class M> struct unique_lock {
    unique_lock() = default; explicit unique_lock(M&) {}
    void lock() {} void unlock() {}
};
template <class M> struct lock_guard { explicit lock_guard(M&) {} };
template <class... M> struct scoped_lock { explicit scoped_lock(M&...) {} };
struct condition_variable {
    void notify_one() {} void notify_all() {}
    template <class L> void wait(L&) {}
    template <class L, class P> void wait(L&, P) {}
};
struct thread {
    thread() = default;
    template <class F, class... A> explicit thread(F&&, A&&...) {}
    void join() {} void detach() {} bool joinable() const { return false; }
    static unsigned hardware_concurrency() { return 1; }
};
}
