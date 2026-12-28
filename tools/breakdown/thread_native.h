// Stand-in for Stockfish's thread_native.h in the single-threaded WebAssembly build: no thread is ever started.
#ifndef THREAD_NATIVE_H_INCLUDED
#define THREAD_NATIVE_H_INCLUDED
#include <thread>
#include <utility>
#include "misc.h"
namespace Stockfish {
struct NativeThreadOptions { bool largeStack{}; NativeThreadOptions& setLargeStack(bool v) { largeStack = v; return *this; } };
using NativeThread = std::thread;
template<class F, class... A> NativeThread create_native_thread(NativeThreadOptions, F&&, A&&...) { return NativeThread(); }
}
#endif
