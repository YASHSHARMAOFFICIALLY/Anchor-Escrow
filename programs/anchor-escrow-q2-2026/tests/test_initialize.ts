import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { AnchorEscrowQ22026 } from "../../../target/types/anchor_escrow_q2_2026";
import NodeWallet from "@anchor-lang/core/dist/cjs/nodewallet";
import { Keypair, PublicKey
 } from "@solana/web3.js";
 import { BN } from "bn.js";
 import {randomBytes} from "crypto"
 const commitment = "confirmed";

 import { createMint, createAssociatedTokenAccount, mintTo, getAssociatedTokenAddressSync, getOrCreateAssociatedTokenAccount, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID } from "@solana/spl-token";

describe("anchor-escroow-q2-2026",()=>{

    const confirmTx = async(signature:string)=>{
        const latestBlockhash = await anchor.getProvider().connection.getLatestBlockhash();
        await anchor.getProvider().connection.confirmTransaction({
            signature,
            ...latestBlockhash
        },
            commitment   
    )
    }
    const provider = anchor.AnchorProvider.env();
    anchor.setProvider(provider);
    const program = anchor.workspace.AnchorEscrowQ22026 as Program<AnchorEscrowQ22026>
    const connection = provider.connection;
    const payer = provider.wallet as NodeWallet
    const taker = Keypair.generate();



    let mintA:PublicKey;
    let mintB:PublicKey;

    let makerAtaA:PublicKey;
    let makerAtaB:PublicKey;

    let takerAtaA:PublicKey;
    let takerAtaB:PublicKey;

    let vault:PublicKey;


    const seed = new BN(randomBytes(8))


    const escrow = PublicKey.findProgramAddressSync(
        [Buffer.from("escrow"),payer.publicKey.toBuffer(),seed.toArrayLike(Buffer,"le",8)],
        program.programId
    )[0];

    it("Request airdrop to payer and taker",async()=>{
        const signatures = await Promise.all([payer,taker].map(async(k)=>{
            return await anchor.getProvider().connection.requestAirdrop(k.publicKey,100*anchor.web3.LAMPORTS_PER_SOL)

        }));
        await Promise.all(signatures.map(confirmTx));
    });

    it("Mint Token to maker and Taker",async()=>{
        mintA = await  createMint(
            connection,
            payer.payer,
            provider.publicKey,
            provider.publicKey,
            6
        )
        console.log("Mint A: ",mintA.toBase58())

        mintB = await createMint(
            connection,
            payer.payer,
            provider.publicKey,
            provider.publicKey,
            6
        )
        console.log("Mint B: ",mintB.toBase58())

        vault = getAssociatedTokenAddressSync(mintA,escrow,true)

        makerAtaA = (await getOrCreateAssociatedTokenAccount(
            connection,
            payer.payer,
            mintA,
            provider.publicKey,
        )).address

        makerAtaB = (await getOrCreateAssociatedTokenAccount(
            connection,
            payer.payer,
            mintB,
            provider.publicKey,
        )).address

        takerAtaA = (await getOrCreateAssociatedTokenAccount(
            connection,
            payer.payer,
            mintA,
            taker.publicKey,
        )).address

        takerAtaB = (await getOrCreateAssociatedTokenAccount(
            connection,
            payer.payer,
            mintB,
            taker.publicKey,
        )).address


        await mintTo(connection, payer.payer, mintA, makerAtaA, provider.publicKey, 1_000_000_000);
        await mintTo(connection, payer.payer, mintB, takerAtaB, provider.publicKey, 1_000_000_000);
    })

    it("Initialize escrow", async () => {
        const depositAmount = new BN(100_000_000); // 100 token A
        const receiveAmount = new BN(50_000_000);  // 50 token B

        const tx = await program.methods
            .initialize(seed, receiveAmount, depositAmount)
            .accountsPartial({
                maker: provider.publicKey,
                mintA: mintA,
                mintB: mintB,
                makerAtaA: makerAtaA,
                escrow: escrow,
                valut: vault,
                tokenProgram: TOKEN_PROGRAM_ID,
                associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
                systemProgram: anchor.web3.SystemProgram.programId,
            })
            .rpc();

        await confirmTx(tx);
        console.log("Initialize tx:", tx);

        // Verify escrow state
        const escrowAccount = await program.account.escrow.fetch(escrow);
        console.log("Escrow seed:", escrowAccount.seed.toString());
        console.log("Escrow maker:", escrowAccount.maker.toBase58());
        console.log("Escrow receive:", escrowAccount.recieve.toString());
    })

    it("Take escrow", async () => {
        const tx = await program.methods
            .take()
            .accountsPartial({
                taker: taker.publicKey,
                maker: provider.publicKey,
                mintA: mintA,
                mintB: mintB,
                takerAtaA: takerAtaA,
                takerAtaB: takerAtaB,
                makerAtaB: makerAtaB,
                escrow: escrow,
                vault: vault,
                tokenProgram: TOKEN_PROGRAM_ID,
                associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
                systemProgram: anchor.web3.SystemProgram.programId,
            })
            .signers([taker])
            .rpc();

        await confirmTx(tx);
        console.log("Take tx:", tx);
    })

    // --- Refund flow: create a new escrow, then refund it ---

    const seed2 = new BN(randomBytes(8));
    const escrow2 = PublicKey.findProgramAddressSync(
        [Buffer.from("escrow"), payer.publicKey.toBuffer(), seed2.toArrayLike(Buffer, "le", 8)],
        program.programId
    )[0];
    let vault2: PublicKey;

    it("Initialize escrow for refund test", async () => {
        vault2 = getAssociatedTokenAddressSync(mintA, escrow2, true);

        const depositAmount = new BN(50_000_000); // 50 token A
        const receiveAmount = new BN(25_000_000); // 25 token B

        const tx = await program.methods
            .initialize(seed2, receiveAmount, depositAmount)
            .accountsPartial({
                maker: provider.publicKey,
                mintA: mintA,
                mintB: mintB,
                makerAtaA: makerAtaA,
                escrow: escrow2,
                valut: vault2,
                tokenProgram: TOKEN_PROGRAM_ID,
                associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
                systemProgram: anchor.web3.SystemProgram.programId,
            })
            .rpc();

        await confirmTx(tx);
        console.log("Initialize (for refund) tx:", tx);
    })

    it("Refund escrow", async () => {
        const tx = await program.methods
            .refund()
            .accountsPartial({
                maker: provider.publicKey,
                mintA: mintA,
                makerAtaA: makerAtaA,
                escrow: escrow2,
                vault: vault2,
                tokenProgram: TOKEN_PROGRAM_ID,
                systemProgram: anchor.web3.SystemProgram.programId,
            })
            .rpc();

        await confirmTx(tx);
        console.log("Refund tx:", tx);

        // Verify escrow account is closed
        const escrowAccount = await connection.getAccountInfo(escrow2);
        console.log("Escrow after refund:", escrowAccount); // should be null
    })
})