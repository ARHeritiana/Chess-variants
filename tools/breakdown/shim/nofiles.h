// The wasm C++ library is built without files. The engine only opens them for things this build never does
// (logs, network files, variant files, tablebases): streams that fail to open are enough.
#pragma once
#include <istream>
#include <ostream>
#include <string>
namespace std {
#define NOFILE(NAME, BASE) \
template <> class NAME<char, char_traits<char>> : public BASE<char, char_traits<char>> { \
public: \
    NAME() : BASE<char, char_traits<char>>(nullptr) {} \
    template <class... A> explicit NAME(const char*, A&&...) : BASE<char, char_traits<char>>(nullptr) { this->setstate(ios_base::failbit); } \
    template <class... A> explicit NAME(const string&, A&&...) : BASE<char, char_traits<char>>(nullptr) { this->setstate(ios_base::failbit); } \
    template <class... A> void open(A&&...) { this->setstate(ios_base::failbit); } \
    bool is_open() const { return false; } \
    void close() {} \
};
NOFILE(basic_ifstream, basic_istream)
NOFILE(basic_ofstream, basic_ostream)
NOFILE(basic_fstream, basic_iostream)
#undef NOFILE
namespace this_thread { template <class D> void sleep_for(const D&) {} inline void yield() {} }
}
