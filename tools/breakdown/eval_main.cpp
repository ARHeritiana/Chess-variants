// Theme-by-theme evaluation for Chess Variants: Fairy-Stockfish's classical evaluation of one position, as a
// WebAssembly module with no search and no threads. Part of this project's build of Fairy-Stockfish (GPL-3).
//   fen_buffer(): where to write a FEN (nul-terminated, under 256 bytes)
//   eval_fen():   evaluates it and returns the trace table as text
//   engine_name(): the engine's name and version
#include <map>
#include <memory>
#include <string>

#include "bitboard.h"
#include "endgame.h"
#include "evaluate.h"
#include "misc.h"
#include "nnue/network.h"
#include "numa.h"
#include "piece.h"
#include "position.h"
#include "psqt.h"
#include "search.h"
#include "thread.h"
#include "tt.h"
#include "uci.h"
#include "variant.h"

using namespace Stockfish;

namespace {
char        fenBuffer[256];
std::string out;

struct Host {
    NumaReplicationContext                        numa{NumaConfig{}};
    LazyNumaReplicated<Eval::NNUE::Network>       networks;
    std::map<NumaIndex, SharedHistories>          histories;
    std::unique_ptr<Search::SharedState>          shared;
    std::unique_ptr<Search::Worker>               worker;
    const Variant*                                chess;
    Host() :
        networks(numa, std::move(*std::make_unique<Eval::NNUE::Network>(
                         Eval::NNUE::EvalFile{EvalFileDefaultName, "None", ""}))) {
        chess = variants.find("chess")->second;
        PSQT::init(chess);
        histories.try_emplace(0, 1);
        shared = std::make_unique<Search::SharedState>(Options, Threads, TT, histories, networks);
        worker = std::make_unique<Search::Worker>(*shared, nullptr, 0, 0, 1, NumaReplicatedAccessToken());
    }
};

Host& engine() {
    static Host* e = [] {
        pieceMap.init();
        variants.init();
        UCI::init(Options);
        Bitboards::init();
        Position::init();
        Bitbases::init();
        Endgames::init();
        Eval::useNNUE = false;
        return new Host();
    }();
    return *e;
}
}  // namespace

#define EXPORT(name) __attribute__((export_name(name)))

extern "C" {
EXPORT("fen_buffer") char* fen_buffer() { return fenBuffer; }

EXPORT("eval_fen") const char* eval_fen() {
    Host&        e = engine();
    StateInfo    st;
    Position     pos;
    fenBuffer[sizeof(fenBuffer) - 1] = 0;
    pos.set(e.chess, fenBuffer, false, &st, e.worker.get());
    out = Eval::trace(pos, *e.networks);
    return out.c_str();
}

EXPORT("engine_name") const char* engine_name() {
    engine();
    out = engine_info();
    return out.c_str();
}
}
