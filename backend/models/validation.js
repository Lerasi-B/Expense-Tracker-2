import {body} from "express-validator";

export const validate =(method) =>{
    switch (method){
        case"signup form":{
            return[
                body('fname', 'field is compulsory').exists(),
                body('email').exists().isEmail()
            ]
        }
    }
}